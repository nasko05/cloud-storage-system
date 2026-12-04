"""merge duplicate sibling folders, then make sibling folder names unique

Two concurrent "create folder" requests (a folder upload sends several files at
once) could both pass the application's name check and insert the same folder
twice. This merges every such duplicate into its oldest copy and adds a unique
index so the database rejects the second insert from now on.

Merging: for each group of sibling folders whose names match ignoring case, the
oldest (created_at, id) is kept. The others' subfolders and files move into it
(a file whose name is already taken there becomes "name (2).ext", "(3)", ...),
then the emptied copies are deleted. Moving subfolders can create duplicates
one level down, so this repeats until none are left. File ids don't change, so
shares and public links keep pointing at the same files.

Revision ID: c3d4e5f6a7b8
Revises: a1b2c3d4e5f6
Create Date: 2026-12-04 00:00:00.000000
"""
from __future__ import annotations

import os

import sqlalchemy as sa
from alembic import op

revision = 'c3d4e5f6a7b8'
down_revision = 'a1b2c3d4e5f6'
branch_labels = None
depends_on = None

INDEX_NAME = 'uq_folders_owner_parent_lname'


def _numbered(filename: str, n: int) -> str:
    stem, ext = os.path.splitext(filename)
    if not stem:  # dotfile such as ".env": keep the whole name as the stem
        stem, ext = filename, ''
    return f'{stem} ({n}){ext}'


def _free_name(filename: str, taken: set[str]) -> str:
    if filename.lower() not in taken:
        return filename
    n = 2
    while _numbered(filename, n).lower() in taken:
        n += 1
    return _numbered(filename, n)


def merge_duplicate_folders(conn: sa.engine.Connection) -> int:
    """Merge duplicate sibling folders in place; returns how many were removed."""
    removed = 0
    while True:
        groups = conn.execute(sa.text(
            'SELECT owner_id, parent_folder_id, lower(name) AS lname FROM folders '
            'GROUP BY owner_id, parent_folder_id, lower(name) HAVING count(*) > 1'
        )).fetchall()
        if not groups:
            return removed
        for owner_id, parent_id, lname in groups:
            ids = [row[0] for row in conn.execute(sa.text(
                'SELECT id FROM folders WHERE owner_id = :o AND parent_folder_id = :p '
                'AND lower(name) = :n ORDER BY created_at, id'
            ), {'o': owner_id, 'p': parent_id, 'n': lname})]
            keeper, duplicates = ids[0], ids[1:]
            taken = {row[0].lower() for row in conn.execute(sa.text(
                'SELECT filename FROM files WHERE owner_id = :o AND parent_folder_id = :k'
            ), {'o': owner_id, 'k': keeper})}
            for dup in duplicates:
                conn.execute(sa.text(
                    'UPDATE folders SET parent_folder_id = :k '
                    'WHERE owner_id = :o AND parent_folder_id = :d'
                ), {'k': keeper, 'o': owner_id, 'd': dup})
                files = conn.execute(sa.text(
                    'SELECT id, filename FROM files WHERE owner_id = :o AND parent_folder_id = :d '
                    'ORDER BY created_at, id'
                ), {'o': owner_id, 'd': dup}).fetchall()
                for file_id, filename in files:
                    new_name = _free_name(filename, taken)
                    taken.add(new_name.lower())
                    conn.execute(sa.text(
                        'UPDATE files SET parent_folder_id = :k, filename = :f WHERE id = :i'
                    ), {'k': keeper, 'f': new_name, 'i': file_id})
                conn.execute(sa.text('DELETE FROM folders WHERE id = :d'), {'d': dup})
                removed += 1


def upgrade() -> None:
    merge_duplicate_folders(op.get_bind())
    op.create_index(
        INDEX_NAME,
        'folders',
        ['owner_id', 'parent_folder_id', sa.text('lower(name)')],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index(INDEX_NAME, table_name='folders')
