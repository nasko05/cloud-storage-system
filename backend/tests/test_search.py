"""GET /v2/search: case-insensitive name search across a user's drive."""

from __future__ import annotations

from conftest import auth_header, register_and_login, upload_file

from app.services import path_of_folder


def _create_folder(client, token, name, parent="root"):
    resp = client.post(f"/v2/folders/{parent}/folders", json={"name": name}, headers=auth_header(token))
    assert resp.status_code == 201, resp.text
    return resp.json()["folderId"]


def _search(client, token, q, **params):
    return client.get("/v2/search", params={"q": q, **params}, headers=auth_header(token))


def test_finds_folders_and_files_with_paths(client):
    token, _, _ = register_and_login(client)
    projects = _create_folder(client, token, "Projects")
    launch = _create_folder(client, token, "Spring Launch", parent=projects)
    upload_file(client, token, "launch-brief.pdf", parent=launch)
    upload_file(client, token, "LAUNCH-notes.txt")
    upload_file(client, token, "holiday.jpg")

    resp = _search(client, token, "launch")
    assert resp.status_code == 200, resp.text
    body = resp.json()

    assert body["query"] == "launch"
    assert body["truncated"] is False
    assert [f["name"] for f in body["folders"]] == ["Spring Launch"]
    assert body["folders"][0]["path"] == "/Projects/Spring Launch"
    assert body["folders"][0]["type"] == "folder"

    files = {f["filename"]: f for f in body["files"]}
    assert set(files) == {"launch-brief.pdf", "LAUNCH-notes.txt"}
    assert files["launch-brief.pdf"]["folderPath"] == "/Projects/Spring Launch"
    assert files["LAUNCH-notes.txt"]["folderPath"] == ""
    assert files["launch-brief.pdf"]["isShared"] is False
    assert files["launch-brief.pdf"]["hasPublicLink"] is False


def test_query_is_trimmed_and_wildcards_are_literal(client):
    token, _, _ = register_and_login(client)
    upload_file(client, token, "100%_done.txt")
    upload_file(client, token, "1000-done.txt")

    percent = _search(client, token, "  100%  ").json()
    assert percent["query"] == "100%"
    assert [f["filename"] for f in percent["files"]] == ["100%_done.txt"]

    underscore = _search(client, token, "%_d").json()
    assert [f["filename"] for f in underscore["files"]] == ["100%_done.txt"]


def test_other_users_items_are_not_returned(client):
    owner, _, _ = register_and_login(client)
    upload_file(client, owner, "secret-plan.txt")
    _create_folder(client, owner, "Secret folder")

    other, _, _ = register_and_login(client)
    body = _search(client, other, "secret").json()
    assert body["files"] == []
    assert body["folders"] == []


def test_limit_caps_each_kind_and_reports_truncation(client):
    token, _, _ = register_and_login(client)
    for i in range(3):
        upload_file(client, token, f"report-{i}.txt")

    body = _search(client, token, "report", limit=2).json()
    assert [f["filename"] for f in body["files"]] == ["report-0.txt", "report-1.txt"]
    assert body["truncated"] is True

    full = _search(client, token, "report", limit=3).json()
    assert len(full["files"]) == 3
    assert full["truncated"] is False


def test_rejects_empty_long_and_out_of_range_queries(client):
    token, _, _ = register_and_login(client)
    assert _search(client, token, "   ").status_code == 400
    assert _search(client, token, "x" * 201).status_code == 400
    assert _search(client, token, "a", limit=0).status_code == 400
    assert _search(client, token, "a", limit=51).status_code == 400


def test_requires_authentication(client):
    assert client.get("/v2/search", params={"q": "a"}).status_code == 401


def test_path_of_folder_survives_cycles_and_dangling_parents():
    index = {"a": ("A", "b"), "b": ("B", "a"), "c": ("C", "missing")}
    assert path_of_folder(index, "root") == ""
    assert path_of_folder(index, "a") == "/B/A"
    assert path_of_folder(index, "c") == "/C"
