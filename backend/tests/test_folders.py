import pytest
from conftest import auth_header, register_and_login, upload_file


def _create_folder(client, token, name, parent="root"):
    return client.post(
        f"/v2/folders/{parent}/folders", json={"name": name}, headers=auth_header(token)
    ).json()["folderId"]


def test_create_nested_and_list(client):
    token, _, _ = register_and_login(client)
    headers = auth_header(token)
    parent = _create_folder(client, token, "Documents")
    child = _create_folder(client, token, "Invoices", parent=parent)
    upload_file(client, token, "a.txt", parent=child)

    root_items = client.get("/v2/folders/root/children", headers=headers).json()["items"]
    assert any(i["type"] == "folder" and i["name"] == "Documents" for i in root_items)

    child_items = client.get(f"/v2/folders/{child}/children", headers=headers).json()["items"]
    assert any(i["type"] == "file" and i["filename"] == "a.txt" for i in child_items)


def test_non_recursive_delete_blocks_non_empty(client):
    token, _, _ = register_and_login(client)
    headers = auth_header(token)
    folder = _create_folder(client, token, "Full")
    upload_file(client, token, "inside.txt", parent=folder)

    blocked = client.delete(f"/v2/folders/{folder}", headers=headers)
    assert blocked.status_code == 409

    ok = client.delete(f"/v2/folders/{folder}?recursive=true", headers=headers)
    assert ok.status_code == 200
    assert ok.json()["deletedFiles"] == 1


def test_cannot_move_folder_into_descendant(client):
    token, _, _ = register_and_login(client)
    headers = auth_header(token)
    parent = _create_folder(client, token, "Parent")
    child = _create_folder(client, token, "Child", parent=parent)

    resp = client.patch(f"/v2/folders/{parent}", json={"destinationFolderId": child}, headers=headers)
    assert resp.status_code == 400


def test_share_and_public_link_flags(client):
    token, user_id, _ = register_and_login(client)
    headers = auth_header(token)
    file_id = upload_file(client, token, "flagged.txt")

    client.put(
        f"/v2/files/{file_id}/shares/email:friend@example.com",
        json={"permission": "read"},
        headers=headers,
    )
    client.post(f"/v2/files/{file_id}/public-links", json={}, headers=headers)

    items = client.get("/v2/folders/root/children", headers=headers).json()["items"]
    target = next(i for i in items if i.get("fileId") == file_id)
    assert target["isShared"] is True
    assert target["hasPublicLink"] is True


def test_same_name_sibling_folder_is_409_ignoring_case(client):
    token, _, _ = register_and_login(client)
    _create_folder(client, token, "Trip")
    resp = client.post("/v2/folders/root/folders", json={"name": "trip"}, headers=auth_header(token))
    assert resp.status_code == 409
    assert "already exists" in resp.json()["error"]


def test_database_rejects_duplicate_sibling_folders(client):
    from sqlalchemy.exc import IntegrityError

    from app.database import SessionLocal
    from app.models import Folder

    _, user_id, _ = register_and_login(client)
    db = SessionLocal()
    try:
        db.add(Folder(owner_id=user_id, name="Trip", parent_folder_id="root"))
        db.commit()
        db.add(Folder(owner_id=user_id, name="TRIP", parent_folder_id="root"))
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
        # The same name is fine under another parent.
        db.add(Folder(owner_id=user_id, name="Trip", parent_folder_id="elsewhere"))
        db.commit()
    finally:
        db.close()


def test_a_create_that_races_past_the_name_check_is_still_409(client, monkeypatch):
    """Two concurrent creates both pass ``name_conflict``; the loser must get a
    clean 409 (which uploads treat as "exists"), not a 500."""
    from app import services

    token, _, _ = register_and_login(client)
    headers = auth_header(token)
    _create_folder(client, token, "Trip")
    monkeypatch.setattr(services, "name_conflict", lambda *args, **kwargs: False)

    resp = client.post("/v2/folders/root/folders", json={"name": "Trip"}, headers=headers)
    assert resp.status_code == 409
    assert "already exists" in resp.json()["error"]
    other = _create_folder(client, token, "Notes")
    renamed = client.patch(f"/v2/folders/{other}", json={"newName": "trip"}, headers=headers)
    assert renamed.status_code == 409

    roots = client.get("/v2/folders/root/children", headers=headers).json()["items"]
    assert sorted(i["name"] for i in roots if i["type"] == "folder") == ["Notes", "Trip"]


def test_other_integrity_errors_are_not_reported_as_a_name_clash():
    from sqlalchemy.exc import IntegrityError

    from app import services

    class FailingSession:
        def flush(self):
            raise IntegrityError("INSERT", {}, Exception("FOREIGN KEY constraint failed"))

    with pytest.raises(IntegrityError):
        services._flush_folder_or_conflict(FailingSession())
