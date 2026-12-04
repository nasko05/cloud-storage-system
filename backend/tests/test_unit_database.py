import sqlite3
from pathlib import Path

import pytest
from sqlalchemy.exc import OperationalError

from app import database
from app.config import settings


def test_upgrade_to_head_creates_schema(tmp_path, monkeypatch):
    db_file = tmp_path / "mig.db"
    monkeypatch.setattr(settings, "database_url", f"sqlite:///{db_file}")
    database._upgrade_to_head()

    con = sqlite3.connect(db_file)
    tables = {r[0] for r in con.execute("select name from sqlite_master where type='table'")}
    con.close()
    assert {"users", "files", "folders", "alembic_version"} <= tables


def test_init_db_retries_then_succeeds(monkeypatch):
    monkeypatch.setattr(settings, "run_migrations", True)
    calls = {"n": 0}

    def flaky():
        calls["n"] += 1
        if calls["n"] < 3:
            raise OperationalError("stmt", {}, Exception("not ready"))

    monkeypatch.setattr(database, "_upgrade_to_head", flaky)
    monkeypatch.setattr(database.time, "sleep", lambda _s: None)
    database.init_db(retries=5, delay=0)
    assert calls["n"] == 3


def test_init_db_gives_up(monkeypatch):
    monkeypatch.setattr(settings, "run_migrations", True)

    def always_fail():
        raise OperationalError("stmt", {}, Exception("never ready"))

    monkeypatch.setattr(database, "_upgrade_to_head", always_fail)
    monkeypatch.setattr(database.time, "sleep", lambda _s: None)
    with pytest.raises(RuntimeError):
        database.init_db(retries=2, delay=0)


def test_migration_merges_duplicate_sibling_folders(tmp_path, monkeypatch):
    """Duplicates created by the old create-folder race are merged into the
    oldest copy before the unique index is added."""
    from alembic import command
    from alembic.config import Config

    db_file = tmp_path / "dups.db"
    url = f"sqlite:///{db_file}"
    monkeypatch.setattr(settings, "database_url", url)
    app_dir = Path(database.__file__).resolve().parent
    cfg = Config(str(app_dir.parent / "alembic.ini"))
    cfg.set_main_option("script_location", str(app_dir / "migrations"))
    cfg.set_main_option("sqlalchemy.url", url)
    command.upgrade(cfg, "a1b2c3d4e5f6")

    con = sqlite3.connect(db_file)
    con.execute(
        "insert into users (id, email, password_hash, is_confirmed, created_at) "
        "values ('u1', 'a@x.io', 'h', 1, '2026-01-01')"
    )

    def folder(fid, name, parent, created):
        con.execute(
            "insert into folders (id, owner_id, name, parent_folder_id, created_at, updated_at) "
            "values (?, 'u1', ?, ?, ?, ?)",
            (fid, name, parent, created, created),
        )

    def file(fid, name, parent, created):
        con.execute(
            "insert into files (id, owner_id, owner_email, filename, parent_folder_id, storage_key, "
            "content_type, size, status, created_at, updated_at) "
            "values (?, 'u1', 'a@x.io', ?, ?, ?, 'image/jpeg', 1, 'available', ?, ?)",
            (fid, name, parent, f"k/{fid}", created, created),
        )

    folder("keep", "Trip", "root", "2026-01-01")
    folder("dup", "trip", "root", "2026-01-02")
    folder("other", "Trip", "elsewhere", "2026-01-03")  # different parent: untouched
    folder("sub-keep", "Day 1", "keep", "2026-01-01")
    folder("sub-dup", "day 1", "dup", "2026-01-02")
    file("f1", "a.jpg", "keep", "2026-01-01")
    file("f2", "A.jpg", "dup", "2026-01-02")
    file("f3", "b.jpg", "dup", "2026-01-02")
    file("f4", "c.jpg", "sub-dup", "2026-01-02")
    file("f5", "c.jpg", "sub-keep", "2026-01-01")
    con.execute(
        "insert into shares (id, file_id, principal_type, principal_value, principal_display, permission, "
        "shared_by, shared_by_email, shared_at, updated_at) "
        "values ('s1', 'f2', 'email', 'b@x.io', 'b@x.io', 'download', 'u1', 'a@x.io', '2026-01-02', '2026-01-02')"
    )
    con.commit()
    con.close()

    command.upgrade(cfg, "head")

    con = sqlite3.connect(db_file)
    folders = dict(con.execute("select id, parent_folder_id from folders").fetchall())
    assert folders == {"keep": "root", "other": "elsewhere", "sub-keep": "keep"}
    files = {fid: (name, parent) for fid, name, parent in con.execute(
        "select id, filename, parent_folder_id from files"
    )}
    assert files == {
        "f1": ("a.jpg", "keep"),
        "f2": ("A (2).jpg", "keep"),
        "f3": ("b.jpg", "keep"),
        "f4": ("c (2).jpg", "sub-keep"),
        "f5": ("c.jpg", "sub-keep"),
    }
    assert con.execute("select file_id from shares where id = 's1'").fetchone() == ("f2",)
    indexes = {r[0] for r in con.execute("select name from sqlite_master where type='index'")}
    assert "uq_folders_owner_parent_lname" in indexes
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "insert into folders (id, owner_id, name, parent_folder_id, created_at, updated_at) "
            "values ('x', 'u1', 'TRIP', 'root', '2026-02-01', '2026-02-01')"
        )
    con.close()

    command.downgrade(cfg, "a1b2c3d4e5f6")
    con = sqlite3.connect(db_file)
    indexes = {r[0] for r in con.execute("select name from sqlite_master where type='index'")}
    con.close()
    assert "uq_folders_owner_parent_lname" not in indexes
