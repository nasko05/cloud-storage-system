"""Name search across a user's whole drive (folders and files)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..deps import CurrentUser, get_current_user, get_db
from ..errors import ApiError
from ..schemas import SearchFileOut, SearchFolderOut, SearchOut
from ..services import (
    derive_file_flags,
    folder_index,
    path_of_folder,
    search_files_by_name,
    search_folders_by_name,
)
from ..utils import iso

router = APIRouter(prefix="/v2/search", tags=["search"])

DEFAULT_LIMIT = 20
MAX_LIMIT = 50
MAX_QUERY_LENGTH = 200


@router.get("")
def search(
    q: str = Query(default=""),
    limit: int = Query(default=DEFAULT_LIMIT, ge=1, le=MAX_LIMIT),
    user: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    """Folders and files whose name contains ``q`` (case-insensitive).

    Each kind returns at most ``limit`` rows; ``truncated`` says whether either
    kind had more. Paths are slash-joined from the root (``""`` is the root)."""
    query = q.strip()
    if not query:
        raise ApiError(400, "Search query required")
    if len(query) > MAX_QUERY_LENGTH:
        raise ApiError(400, f"Search query must be at most {MAX_QUERY_LENGTH} characters")

    folders = search_folders_by_name(db, user.id, query, limit + 1)
    files = search_files_by_name(db, user.id, query, limit + 1)
    truncated = len(folders) > limit or len(files) > limit
    folders, files = folders[:limit], files[:limit]

    index = folder_index(db, user.id)
    flags = derive_file_flags(db, [row.id for row in files])

    return SearchOut(
        query=query,
        folders=[
            SearchFolderOut(
                folderId=row.id,
                name=row.name,
                parentFolderId=row.parent_folder_id,
                createdAt=iso(row.created_at),
                updatedAt=iso(row.updated_at),
                path=path_of_folder(index, row.id),
            )
            for row in folders
        ],
        files=[
            SearchFileOut(
                fileId=row.id,
                filename=row.filename,
                parentFolderId=row.parent_folder_id,
                size=row.size,
                contentType=row.content_type,
                status=row.status,
                isShared=flags[row.id]["isShared"],
                hasPublicLink=flags[row.id]["hasPublicLink"],
                createdAt=iso(row.created_at),
                updatedAt=iso(row.updated_at),
                folderPath=path_of_folder(index, row.parent_folder_id),
            )
            for row in files
        ],
        truncated=truncated,
    ).model_dump()
