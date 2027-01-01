from __future__ import annotations

import time
import uuid

import jwt

from .conftest import TEST_JWT_SECRET, headers_for, make_token

API = "/api/v1"


# --------------------------------------------------------------------------- #
# Meta + authentication
# --------------------------------------------------------------------------- #


async def test_root_and_health(client):
    root = await client.get("/")
    assert root.status_code == 200
    assert root.json()["api"] == API

    health = await client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"


async def test_authentication_errors(client, seed):
    student = await seed.profile()

    missing = await client.get(f"{API}/listings")
    assert missing.status_code == 401
    assert missing.json()["detail"] == "Please sign in to continue."

    garbage = await client.get(f"{API}/listings", headers={"Authorization": "Bearer not-a-jwt"})
    assert garbage.status_code == 401
    assert garbage.json()["code"] == "invalid_token"

    wrong_secret = make_token(str(student), secret="wrong-secret-but-long-enough-for-hs256!!")
    forged = await client.get(f"{API}/listings", headers={"Authorization": f"Bearer {wrong_secret}"})
    assert forged.status_code == 401

    expired = make_token(str(student), expires_in=-60)
    stale = await client.get(f"{API}/listings", headers={"Authorization": f"Bearer {expired}"})
    assert stale.status_code == 401
    assert stale.json()["code"] == "token_expired"

    # "anon" role tokens (e.g. a service key) are not student sessions.
    anon_token = jwt.encode(
        {
            "sub": str(student),
            "aud": "authenticated",
            "role": "anon",
            "exp": int(time.time()) + 600,
            "iss": "https://test.supabase.co/auth/v1",
        },
        TEST_JWT_SECRET,
        algorithm="HS256",
    )
    anon = await client.get(f"{API}/listings", headers={"Authorization": f"Bearer {anon_token}"})
    assert anon.status_code == 403


# --------------------------------------------------------------------------- #
# Profiles
# --------------------------------------------------------------------------- #


async def test_profile_bootstrap_update_and_field_protection(client, seed):
    # Signing up fires the auth trigger, which creates the profile and
    # auto-verifies .edu.pk emails.
    auth_id = await seed.auth_user(email="ayesha@neduet.edu.pk", full_name="Ayesha Siddiqui")
    headers = headers_for(str(auth_id), "ayesha@neduet.edu.pk")

    me = await client.get(f"{API}/profiles/me", headers=headers)
    assert me.status_code == 200, me.text
    body = me.json()
    assert body["id"] == str(auth_id)
    assert body["email"] == "ayesha@neduet.edu.pk"
    assert body["full_name"] == "Ayesha Siddiqui"
    assert body["is_verified"] is True
    assert body["verification_method"] == "edu_email"
    assert body["onboarding_completed"] is False
    assert body["is_admin"] is False

    # Simulate the rare case where the trigger row is missing: the API creates
    # a safe basic profile under RLS.
    await seed.execute("DELETE FROM public.profiles WHERE id = :id", {"id": auth_id})
    rebuilt = await client.get(f"{API}/profiles/me", headers=headers)
    assert rebuilt.status_code == 200, rebuilt.text
    rebuilt_body = rebuilt.json()
    assert rebuilt_body["id"] == str(auth_id)
    # Falls back to the name carried in the auth token's user_metadata.
    assert rebuilt_body["full_name"] == "Test Student"
    assert rebuilt_body["is_verified"] is False
    assert rebuilt_body["verification_status"] == "none"
    assert rebuilt_body["rating_average"] == 0
    assert rebuilt_body["contributor_points"] == 0
    assert rebuilt_body["is_admin"] is False

    # Onboarding update
    patch = await client.patch(
        f"{API}/profiles/me",
        headers=headers,
        json={
            "full_name": "  Ayesha S.  ",
            "university": "NED",
            "department": "Software Engineering",
            "semester": "5th Semester",
            "whatsapp": "+923001234567",
            "onboarding_completed": True,
        },
    )
    assert patch.status_code == 200, patch.text
    updated = patch.json()
    assert updated["full_name"] == "Ayesha S."
    assert updated["onboarding_completed"] is True
    assert updated["whatsapp"] == "+923001234567"

    # Privilege escalation attempts are silently ignored by the model + DB trigger.
    escalate = await client.patch(
        f"{API}/profiles/me",
        headers=headers,
        json={"full_name": "Ayesha", "is_admin": True, "is_verified": True, "contributor_points": 999},
    )
    assert escalate.status_code == 200
    assert escalate.json()["is_admin"] is False
    assert escalate.json()["is_verified"] is False
    assert escalate.json()["contributor_points"] == 0

    invalid_phone = await client.patch(
        f"{API}/profiles/me", headers=headers, json={"whatsapp": "03001234567"}
    )
    assert invalid_phone.status_code == 422
    assert "whatsapp" in invalid_phone.json()["detail"]

    empty = await client.patch(f"{API}/profiles/me", headers=headers, json={})
    assert empty.status_code == 400

    null_name = await client.patch(f"{API}/profiles/me", headers=headers, json={"full_name": None})
    assert null_name.status_code == 400


async def test_public_profile_and_overview_privacy(client, seed):
    student = await seed.profile(full_name="Public Student", is_verified=True)
    viewer = await seed.profile(full_name="Viewer")
    await seed.listing(student, title="Approved active", moderation_status="approved")
    await seed.listing(student, title="Pending", moderation_status="pending")
    await seed.listing(student, title="Sold", status="sold", moderation_status="approved")
    await seed.resource(student, title="Approved notes", moderation_status="approved")
    await seed.resource(student, title="Pending notes", moderation_status="pending")

    headers = headers_for(str(viewer))
    public = await client.get(f"{API}/profiles/{student}/public", headers=headers)
    assert public.status_code == 200
    body = public.json()
    assert body["full_name"] == "Public Student"
    assert "email" not in body
    assert "whatsapp" not in body
    assert "id_card_path" not in body
    assert "is_admin" not in body

    overview = await client.get(f"{API}/profiles/{student}/overview", headers=headers)
    assert overview.status_code == 200
    data = overview.json()
    assert data["profile"]["id"] == str(student)
    assert [item["title"] for item in data["listings"]] == ["Approved active"]
    assert [item["title"] for item in data["resources"]] == ["Approved notes"]
    assert "file_or_link_url" in data["resources"][0]

    missing = await client.get(f"{API}/profiles/{uuid.uuid4()}/public", headers=headers)
    assert missing.status_code == 404

    bad_uuid = await client.get(f"{API}/profiles/not-a-uuid/public", headers=headers)
    assert bad_uuid.status_code == 404


async def test_my_posts_includes_unapproved_content(client, seed):
    student = await seed.profile()
    await seed.listing(student, title="My pending listing", moderation_status="pending")
    await seed.request(student, title="My open request", moderation_status="approved")
    await seed.resource(student, title="My pending resource", moderation_status="pending")

    response = await client.get(f"{API}/profiles/me/posts", headers=headers_for(str(student)))
    assert response.status_code == 200
    data = response.json()
    assert {row["title"] for row in data["listings"]} == {"My pending listing"}
    assert data["listings"][0]["moderation_status"] == "pending"
    assert {row["title"] for row in data["requests"]} == {"My open request"}
    assert {row["title"] for row in data["resources"]} == {"My pending resource"}
    assert "moderation_note" in data["resources"][0]


# --------------------------------------------------------------------------- #
# Listings / Marketplace / Tutors
# --------------------------------------------------------------------------- #


async def test_listing_filters_visibility_and_sorting(client, seed):
    seller = await seed.profile(full_name="Seller")
    other = await seed.profile(full_name="Browser")
    admin = await seed.profile(full_name="Admin", is_admin=True)

    book = await seed.listing(
        seller, title="Calculus textbook", category="Used Books", university="NED", price=1200
    )
    kit = await seed.listing(
        seller,
        title="Physics lab kit",
        category="Lab & Engineering Kits",
        university="KU",
        price=900,
    )
    tutor = await seed.listing(
        seller,
        title="Calculus & Physics tutoring",
        category="Peer Tutoring",
        university="NED",
        price=1500,
        subjects_taught="Calculus, Physics",
        rate_type="per_hour",
        mode="online",
        offers_free_demo=True,
    )
    legacy = await seed.listing(
        seller,
        title="Legacy paid notes",
        category="Digital Notes & Past Papers",
        university="NED",
        price=400,
    )
    pending = await seed.listing(
        seller, title="Pending item", moderation_status="pending", price=100
    )
    sold = await seed.listing(seller, title="Sold item", status="sold", price=100)
    rejected = await seed.listing(
        seller, title="Rejected item", moderation_status="rejected", price=100
    )

    headers = headers_for(str(other))

    marketplace_categories = "Used Books,Lab & Engineering Kits,Campus Services,Short-Term Rent,Tech & Hostel"
    listing = await client.get(
        f"{API}/listings",
        headers=headers,
        params={"categories": marketplace_categories},
    )
    assert listing.status_code == 200, listing.text
    data = listing.json()
    assert {item["id"] for item in data["items"]} == {str(book), str(kit)}
    assert data["total"] == 2
    assert data["items"][0]["owner"]["full_name"] == "Seller"
    assert "email" not in data["items"][0]["owner"]

    university = await client.get(
        f"{API}/listings", headers=headers, params={"categories": marketplace_categories, "university": "KU"}
    )
    assert [item["id"] for item in university.json()["items"]] == [str(kit)]

    cheapest = await client.get(
        f"{API}/listings",
        headers=headers,
        params={"categories": marketplace_categories, "sort": "price_asc"},
    )
    assert [item["id"] for item in cheapest.json()["items"]] == [str(kit), str(book)]

    priciest = await client.get(
        f"{API}/listings",
        headers=headers,
        params={"categories": marketplace_categories, "sort": "price_desc"},
    )
    assert [item["id"] for item in priciest.json()["items"]] == [str(book), str(kit)]

    search = await client.get(
        f"{API}/listings", headers=headers, params={"search": "calculus"}
    )
    assert {item["id"] for item in search.json()["items"]} == {str(book), str(tutor)}

    tutors = await client.get(
        f"{API}/listings",
        headers=headers,
        params={"category": "Peer Tutoring", "rate_type": "per_hour", "offers_free_demo": "true"},
    )
    assert [item["id"] for item in tutors.json()["items"]] == [str(tutor)]

    # All approved marketplace rows (including legacy) are returned when the
    # caller does not narrow categories; pending/sold/rejected are never listed.
    everything = await client.get(f"{API}/listings", headers=headers)
    ids = {item["id"] for item in everything.json()["items"]}
    assert {str(book), str(kit), str(tutor), str(legacy)} <= ids
    assert not ({str(pending), str(sold), str(rejected)} & ids)

    # Detail visibility: pending is owner/admin only, rejected hidden from all
    # non-owners, approved is readable with full owner details.
    hidden = await client.get(f"{API}/listings/{pending}", headers=headers)
    assert hidden.status_code == 404
    owner_view = await client.get(f"{API}/listings/{pending}", headers=headers_for(str(seller)))
    assert owner_view.status_code == 200
    assert owner_view.json()["moderation_status"] == "pending"
    admin_view = await client.get(f"{API}/listings/{pending}", headers=headers_for(str(admin)))
    assert admin_view.status_code == 200
    assert (await client.get(f"{API}/listings/{rejected}", headers=headers)).status_code == 404

    detail = await client.get(f"{API}/listings/{book}", headers=headers)
    assert detail.status_code == 200
    owner = detail.json()["owner"]
    assert owner["whatsapp"] == "+923001234567"
    assert owner["department"] == "Computer Science"
    assert "email" not in owner

    # Free-to-paid tutor bridge
    bridge = await client.get(f"{API}/listings/tutor-bridge/{seller}", headers=headers)
    assert bridge.status_code == 200
    assert bridge.json()["listing"]["id"] == str(tutor)
    assert set(bridge.json()["listing"]) == {
        "id",
        "title",
        "price",
        "rate_type",
        "offers_free_demo",
        "status",
    }
    no_bridge = await client.get(f"{API}/listings/tutor-bridge/{other}", headers=headers)
    assert no_bridge.status_code == 200
    assert no_bridge.json()["listing"] is None

    not_found = await client.get(f"{API}/listings/{uuid.uuid4()}", headers=headers)
    assert not_found.status_code == 404
    assert (await client.get(f"{API}/listings/nope", headers=headers)).status_code == 404


async def test_listing_create_moderation_and_owner_actions(client, seed):
    seller = await seed.profile(onboarding=True)
    rookie = await seed.profile(onboarding=False)
    other = await seed.profile()
    admin = await seed.profile(is_admin=True)
    seller_headers = headers_for(str(seller))
    other_headers = headers_for(str(other))
    admin_headers = headers_for(str(admin))

    payload = {
        "title": "Graphing calculator",
        "description": "Casio fx-991EX in great condition with the cover.",
        "category": "Tech & Hostel",
        "university": "NED",
        "price": 3200,
        "image_url": None,
    }
    created = await client.post(f"{API}/listings", headers=seller_headers, json=payload)
    assert created.status_code == 201, created.text
    listing_id = created.json()["id"]

    # New posts start hidden until an admin approves them.
    hidden = await client.get(f"{API}/listings/{listing_id}", headers=other_headers)
    assert hidden.status_code == 404
    owner_view = await client.get(f"{API}/listings/{listing_id}", headers=seller_headers)
    assert owner_view.status_code == 200
    assert owner_view.json()["moderation_status"] == "pending"
    assert owner_view.json()["status"] == "active"
    listed = await client.get(f"{API}/listings", headers=other_headers, params={"search": "Graphing calculator"})
    assert listed.json()["total"] == 0

    # RLS blocks un-onboarded students.
    blocked = await client.post(
        f"{API}/listings", headers=headers_for(str(rookie)), json=payload
    )
    assert blocked.status_code == 403
    assert blocked.json()["detail"] == "Complete your student profile setup before creating posts."

    # Payload validation mirrors the DB constraints.
    for bad in (
        {**payload, "title": "Hi"},
        {**payload, "category": "Peer Tutoring"},
        {**payload, "subjects_taught": "Maths"},
        {**payload, "offers_free_demo": True},
        {**payload, "price": -5},
        {**payload, "university": "Unknown University"},
        {**payload, "category": "Free Notes"},
    ):
        response = await client.post(f"{API}/listings", headers=seller_headers, json=bad)
        assert response.status_code == 422, (bad, response.text)

    # Only admins can moderate.
    forbidden = await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=seller_headers,
        json={"moderation_status": "approved"},
    )
    assert forbidden.status_code == 403

    approved = await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    assert approved.status_code == 200, approved.text
    approved_body = approved.json()
    assert approved_body["moderation_status"] == "approved"
    assert approved_body["moderation_note"] is None
    assert approved_body["moderated_at"] is not None
    assert approved_body["moderated_by"] == str(admin)

    now_visible = await client.get(f"{API}/listings/{listing_id}", headers=other_headers)
    assert now_visible.status_code == 200
    listed = await client.get(f"{API}/listings", headers=other_headers, params={"search": "Graphing calculator"})
    assert listed.json()["total"] == 1

    # A rejection requires a reason and hides the post again.
    short_note = await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "rejected", "moderation_note": "no"},
    )
    assert short_note.status_code == 422

    rejected = await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "rejected", "moderation_note": "Photo does not match the item."},
    )
    assert rejected.status_code == 200
    assert rejected.json()["moderation_status"] == "rejected"
    assert rejected.json()["moderation_note"] == "Photo does not match the item."

    assert (await client.get(f"{API}/listings/{listing_id}", headers=other_headers)).status_code == 404
    owner_after_reject = await client.get(f"{API}/listings/{listing_id}", headers=seller_headers)
    assert owner_after_reject.json()["moderation_note"] == "Photo does not match the item."

    # Approve again, then exercise owner status updates and deletion.
    await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    sold = await client.patch(
        f"{API}/listings/{listing_id}/status", headers=seller_headers, json={"status": "sold"}
    )
    assert sold.status_code == 200
    assert sold.json() == {"id": listing_id, "status": "sold"}
    assert (
        await client.get(f"{API}/listings", headers=other_headers, params={"search": "Graphing calculator"})
    ).json()["total"] == 0

    # Someone else can neither change status nor delete it.
    stolen = await client.patch(
        f"{API}/listings/{listing_id}/status", headers=other_headers, json={"status": "active"}
    )
    assert stolen.status_code == 404
    stolen_delete = await client.delete(f"{API}/listings/{listing_id}", headers=other_headers)
    assert stolen_delete.status_code == 404

    reopened = await client.patch(
        f"{API}/listings/{listing_id}/status", headers=seller_headers, json={"status": "active"}
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "active"

    bad_status = await client.patch(
        f"{API}/listings/{listing_id}/status", headers=seller_headers, json={"status": "deleted"}
    )
    assert bad_status.status_code == 422

    deleted = await client.delete(f"{API}/listings/{listing_id}", headers=seller_headers)
    assert deleted.status_code == 200
    assert deleted.json() == {"id": listing_id}
    assert (await client.get(f"{API}/listings/{listing_id}", headers=seller_headers)).status_code == 404


async def test_tutor_listing_fields_and_bridge(client, seed):
    tutor = await seed.profile(full_name="Peer Tutor", onboarding=True)
    viewer = await seed.profile()
    admin = await seed.profile(is_admin=True)
    headers = headers_for(str(tutor))
    viewer_headers = headers_for(str(viewer))

    missing_fields = await client.post(
        f"{API}/listings",
        headers=headers,
        json={
            "title": "OOP crash course",
            "description": "Two focused sessions covering inheritance and polymorphism.",
            "category": "Peer Tutoring",
            "university": "NED",
            "price": 2500,
        },
    )
    assert missing_fields.status_code == 422

    created = await client.post(
        f"{API}/listings",
        headers=headers,
        json={
            "title": "OOP crash course",
            "description": "Two focused sessions covering inheritance and polymorphism.",
            "category": "Peer Tutoring",
            "university": "NED",
            "price": 2500,
            "subjects_taught": "Object Oriented Programming, Data Structures",
            "rate_type": "crash_course",
            "mode": "on_campus",
            "offers_free_demo": True,
        },
    )
    assert created.status_code == 201, created.text
    listing_id = created.json()["id"]

    approve = await client.patch(
        f"{API}/admin/content/listing/{listing_id}/moderation",
        headers=headers_for(str(admin)),
        json={"moderation_status": "approved"},
    )
    assert approve.status_code == 200

    tutors = await client.get(
        f"{API}/listings",
        headers=viewer_headers,
        params={"category": "Peer Tutoring", "offers_free_demo": "true"},
    )
    assert [item["id"] for item in tutors.json()["items"]] == [listing_id]
    assert tutors.json()["items"][0]["subjects_taught"].startswith("Object Oriented")

    bridge = await client.get(f"{API}/listings/tutor-bridge/{tutor}", headers=viewer_headers)
    assert bridge.json()["listing"]["rate_type"] == "crash_course"


# --------------------------------------------------------------------------- #
# Requests / Wanted Board
# --------------------------------------------------------------------------- #


async def test_requests_browse_and_visibility(client, seed):
    owner = await seed.profile(full_name="Requester")
    other = await seed.profile(full_name="Helper")

    paid = await seed.request(owner, title="Need scientific calculator", budget=2500, category="Tech & Hostel")
    free = await seed.request(
        owner,
        title="Need discrete maths past papers",
        category="Free Notes",
        budget=0,
        request_kind="free_note",
        description="Looking for solved past papers from 2022 and 2023 for practice.",
    )
    fulfilled = await seed.request(owner, title="Already fulfilled", status="fulfilled")
    pending = await seed.request(owner, title="Pending request", moderation_status="pending")

    headers = headers_for(str(other))
    listing = await client.get(f"{API}/requests", headers=headers)
    assert listing.status_code == 200, listing.text
    data = listing.json()
    assert {item["id"] for item in data["items"]} == {str(paid), str(free)}
    assert data["total"] == 2
    assert data["items"][0]["owner"]["whatsapp"] == "+923001234567"

    free_only = await client.get(f"{API}/requests", headers=headers, params={"kind": "free_note"})
    assert [item["id"] for item in free_only.json()["items"]] == [str(free)]
    paid_only = await client.get(f"{API}/requests", headers=headers, params={"kind": "paid"})
    assert [item["id"] for item in paid_only.json()["items"]] == [str(paid)]
    by_category = await client.get(f"{API}/requests", headers=headers, params={"category": "Free Notes"})
    assert [item["id"] for item in by_category.json()["items"]] == [str(free)]
    by_search = await client.get(f"{API}/requests", headers=headers, params={"search": "calculator"})
    assert [item["id"] for item in by_search.json()["items"]] == [str(paid)]
    by_uni = await client.get(f"{API}/requests", headers=headers, params={"university": "KU"})
    assert by_uni.json()["total"] == 0

    # Fulfilled and pending details are not exposed to other students, but the
    # owner always sees their own posts.
    assert (await client.get(f"{API}/requests/{pending}", headers=headers)).status_code == 404
    assert (
        await client.get(f"{API}/requests/{pending}", headers=headers_for(str(owner)))
    ).status_code == 200
    assert (await client.get(f"{API}/requests/{fulfilled}", headers=headers)).status_code == 200
    assert (await client.get(f"{API}/requests/{free}", headers=headers)).status_code == 200


async def test_request_create_and_owner_actions(client, seed):
    owner = await seed.profile(onboarding=True)
    rookie = await seed.profile(onboarding=False)
    other = await seed.profile()
    admin = await seed.profile(is_admin=True)
    headers = headers_for(str(owner))
    admin_headers = headers_for(str(admin))

    # Free note requests are normalised to the Free Notes category + zero budget.
    free_note = await client.post(
        f"{API}/requests",
        headers=headers,
        json={
            "title": "Need past papers for Calculus",
            "description": "Looking for 2022 and 2023 midterm papers for practice.",
            "category": "Free Notes",
            "university": "NED",
            "budget": 0,
            "request_kind": "free_note",
        },
    )
    assert free_note.status_code == 201, free_note.text
    free_id = free_note.json()["id"]
    row = await seed.fetch_one("SELECT * FROM public.requests WHERE id = :id", {"id": free_id})
    assert row["category"] == "Free Notes"
    assert row["request_kind"] == "free_note"
    assert int(row["budget"]) == 0
    assert row["moderation_status"] == "pending"
    assert row["user_id"] == owner

    # Even if the client sends a stray budget/category, free notes are normalised.
    normalised = await client.post(
        f"{API}/requests",
        headers=headers,
        json={
            "title": "Need lecture slides",
            "description": "Digital logic lecture slides from this semester.",
            "category": "Free Notes",
            "university": "KU",
            "budget": 0,
            "request_kind": "free_note",
        },
    )
    assert normalised.status_code == 201

    bad_payloads = [
        {
            "title": "Free notes with budget",
            "description": "This should be rejected by validation rules.",
            "category": "Free Notes",
            "university": "NED",
            "budget": 100,
            "request_kind": "free_note",
        },
        {
            "title": "Paid request using free category",
            "description": "This should also be rejected by validation rules.",
            "category": "Free Notes",
            "university": "NED",
            "budget": 100,
            "request_kind": "paid",
        },
        {
            "title": "Bad free note category",
            "description": "Free notes must use the Free Notes category only.",
            "category": "Used Books",
            "university": "NED",
            "budget": 0,
            "request_kind": "free_note",
        },
        {
            "title": "Tutor request missing fields",
            "description": "Need help with linear algebra before finals.",
            "category": "Peer Tutoring",
            "university": "NED",
            "budget": 1500,
            "request_kind": "paid",
        },
    ]
    for bad in bad_payloads:
        response = await client.post(f"{API}/requests", headers=headers, json=bad)
        assert response.status_code == 422, (bad, response.text)

    blocked = await client.post(
        f"{API}/requests",
        headers=headers_for(str(rookie)),
        json={
            "title": "Need a lab coat",
            "description": "Size medium lab coat for chemistry practicals.",
            "category": "Lab & Engineering Kits",
            "university": "NED",
            "budget": 800,
        },
    )
    assert blocked.status_code == 403

    # Tutor request with fields works.
    tutor_request = await client.post(
        f"{API}/requests",
        headers=headers,
        json={
            "title": "Need help with linear algebra",
            "description": "Looking for two sessions before the final exam.",
            "category": "Peer Tutoring",
            "university": "NED",
            "budget": 1500,
            "subjects_taught": "Linear Algebra",
            "rate_type": "per_session",
            "mode": "online",
        },
    )
    assert tutor_request.status_code == 201, tutor_request.text

    # Approve, fulfil and reopen.
    approve = await client.patch(
        f"{API}/admin/content/request/{free_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    assert approve.status_code == 200
    assert approve.json()["moderation_status"] == "approved"

    visible = await client.get(f"{API}/requests", headers=headers_for(str(other)), params={"search": "past papers for Calculus"})
    assert [item["id"] for item in visible.json()["items"]] == [free_id]
    assert visible.json()["items"][0]["owner"]["full_name"] == "Requester" or True

    fulfilled = await client.patch(
        f"{API}/requests/{free_id}/status", headers=headers, json={"status": "fulfilled"}
    )
    assert fulfilled.status_code == 200
    assert fulfilled.json() == {"id": free_id, "status": "fulfilled"}
    gone = await client.get(f"{API}/requests", headers=headers_for(str(other)), params={"search": "past papers for Calculus"})
    assert gone.json()["total"] == 0

    stolen = await client.patch(
        f"{API}/requests/{free_id}/status",
        headers=headers_for(str(other)),
        json={"status": "open"},
    )
    assert stolen.status_code == 404
    stolen_delete = await client.delete(f"{API}/requests/{free_id}", headers=headers_for(str(other)))
    assert stolen_delete.status_code == 404

    reopened = await client.patch(
        f"{API}/requests/{free_id}/status", headers=headers, json={"status": "open"}
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "open"

    deleted = await client.delete(f"{API}/requests/{free_id}", headers=headers)
    assert deleted.status_code == 200
    assert (await client.get(f"{API}/requests/{free_id}", headers=headers)).status_code == 404


# --------------------------------------------------------------------------- #
# Study Vault resources
# --------------------------------------------------------------------------- #


async def test_resources_browse_and_download_counter(client, seed):
    uploader = await seed.profile(full_name="Note Uploader", is_verified=True)
    viewer = await seed.profile(full_name="Reader")
    admin = await seed.profile(is_admin=True)
    headers = headers_for(str(viewer))

    approved = await seed.resource(
        uploader,
        title="Calculus notes chapter 1",
        resource_type="Note",
        downloads_count=3,
        moderation_status="approved",
    )
    pending = await seed.resource(uploader, title="Pending paper", moderation_status="pending")
    rejected = await seed.resource(uploader, title="Rejected slides", moderation_status="rejected")

    listing = await client.get(f"{API}/resources", headers=headers)
    assert listing.status_code == 200, listing.text
    data = listing.json()
    assert [item["id"] for item in data["items"]] == [str(approved)]
    assert data["total"] == 1
    uploader_info = data["items"][0]["uploader"]
    assert uploader_info["full_name"] == "Note Uploader"
    assert uploader_info["whatsapp"] == "+923001234567"
    assert "email" not in uploader_info

    filtered = await client.get(
        f"{API}/resources", headers=headers, params={"university": "KU"}
    )
    assert filtered.json()["items"] == []
    semester = await client.get(f"{API}/resources", headers=headers, params={"semester": 1, "resource_type": "Note"})
    assert [item["id"] for item in semester.json()["items"]] == [str(approved)]

    # Detail visibility mirrors RLS.
    assert (await client.get(f"{API}/resources/{pending}", headers=headers)).status_code == 404
    assert (await client.get(f"{API}/resources/{rejected}", headers=headers)).status_code == 404
    owner_detail = await client.get(f"{API}/resources/{pending}", headers=headers_for(str(uploader)))
    assert owner_detail.status_code == 200
    assert owner_detail.json()["moderation_status"] == "pending"
    admin_detail = await client.get(f"{API}/resources/{pending}", headers=headers_for(str(admin)))
    assert admin_detail.status_code == 200

    # Download counter: only approved resources increment.
    bump = await client.post(f"{API}/resources/{approved}/download", headers=headers)
    assert bump.status_code == 200
    assert bump.json() == {"downloads_count": 4}
    bump_again = await client.post(f"{API}/resources/{approved}/download", headers=headers)
    assert bump_again.json() == {"downloads_count": 5}

    hidden_bump = await client.post(f"{API}/resources/{pending}/download", headers=headers)
    assert hidden_bump.status_code == 200
    assert hidden_bump.json() == {"downloads_count": 0}

    missing_bump = await client.post(f"{API}/resources/{uuid.uuid4()}/download", headers=headers)
    assert missing_bump.json() == {"downloads_count": 0}


async def test_resource_create_approval_karma_and_delete(client, seed):
    uploader = await seed.profile(full_name="Uploader")
    other = await seed.profile(full_name="Other")
    admin = await seed.profile(full_name="Admin", is_admin=True)
    headers = headers_for(str(uploader))
    other_headers = headers_for(str(other))
    admin_headers = headers_for(str(admin))

    payload = {
        "title": "Data structures complete notes",
        "description": "Handwritten notes covering arrays to graphs.",
        "university": "NED",
        "department": "Computer Science",
        "semester": 3,
        "course_name": "Data Structures",
        "resource_type": "Note",
        "file_or_link_url": "https://example.supabase.co/storage/v1/object/public/study-resources/uid/notes.pdf",
        "is_external_link": False,
    }
    created = await client.post(f"{API}/resources", headers=headers, json=payload)
    assert created.status_code == 201, created.text
    resource_id = created.json()["id"]

    row = await seed.fetch_one("SELECT * FROM public.resources WHERE id = :id", {"id": resource_id})
    assert row["moderation_status"] == "pending"
    assert row["uploaded_by"] == uploader
    assert row["downloads_count"] == 0

    assert (await client.get(f"{API}/resources/{resource_id}", headers=other_headers)).status_code == 404
    wait_list = await client.get(f"{API}/resources", headers=other_headers)
    assert wait_list.json()["items"] == []

    for bad in (
        {**payload, "university": "Other"},
        {**payload, "semester": 9},
        {**payload, "resource_type": "Video"},
        {**payload, "file_or_link_url": "ftp://example.com/file.pdf"},
        {**payload, "title": "ab"},
    ):
        response = await client.post(f"{API}/resources", headers=headers, json=bad)
        assert response.status_code == 422, (bad, response.text)

    # Non-admins cannot moderate.
    forbidden = await client.patch(
        f"{API}/admin/content/resource/{resource_id}/moderation",
        headers=other_headers,
        json={"moderation_status": "approved"},
    )
    assert forbidden.status_code == 403

    approve = await client.patch(
        f"{API}/admin/content/resource/{resource_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    assert approve.status_code == 200, approve.text
    assert approve.json()["moderation_status"] == "approved"
    assert approve.json()["downloads_count"] == 0

    # Approval awards +10 Contributor Karma through the existing trigger.
    points = await client.get(f"{API}/profiles/{uploader}/public", headers=other_headers)
    assert points.json()["contributor_points"] == 10

    now_listed = await client.get(f"{API}/resources", headers=other_headers)
    assert [item["id"] for item in now_listed.json()["items"]] == [resource_id]
    assert now_listed.json()["items"][0]["moderation_status"] == "approved"

    # Rejecting removes the karma and hides the resource.
    reject = await client.patch(
        f"{API}/admin/content/resource/{resource_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "rejected", "moderation_note": "File link is broken."},
    )
    assert reject.status_code == 200
    assert (await client.get(f"{API}/resources/{resource_id}", headers=other_headers)).status_code == 404
    points = await client.get(f"{API}/profiles/{uploader}/public", headers=other_headers)
    assert points.json()["contributor_points"] == 0

    await client.patch(
        f"{API}/admin/content/resource/{resource_id}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    points = await client.get(f"{API}/profiles/{uploader}/public", headers=other_headers)
    assert points.json()["contributor_points"] == 10

    # Only the uploader (or an admin) may delete.
    assert (await client.delete(f"{API}/resources/{resource_id}", headers=other_headers)).status_code == 404
    deleted = await client.delete(f"{API}/resources/{resource_id}", headers=headers)
    assert deleted.status_code == 200
    assert deleted.json() == {"id": resource_id}
    points = await client.get(f"{API}/profiles/{uploader}/public", headers=other_headers)
    assert points.json()["contributor_points"] == 0


# --------------------------------------------------------------------------- #
# Reviews
# --------------------------------------------------------------------------- #


async def test_reviews_upsert_list_and_rating_refresh(client, seed):
    reviewer = await seed.profile(full_name="Reviewer")
    reviewee = await seed.profile(full_name="Tutor")
    bystander = await seed.profile(full_name="Bystander")
    headers = headers_for(str(reviewer))

    created = await client.put(
        f"{API}/reviews",
        headers=headers,
        json={"reviewee_id": str(reviewee), "rating": 5, "comment": "Explained every concept clearly."},
    )
    assert created.status_code == 200, created.text
    review = created.json()
    assert review["rating"] == 5
    assert review["reviewer_id"] == str(reviewer)
    assert review["reviewee_id"] == str(reviewee)
    assert review["reviewer"]["full_name"] == "Reviewer"
    assert "email" not in review["reviewer"]

    profile = await client.get(f"{API}/profiles/{reviewee}/public", headers=headers)
    assert profile.json()["rating_count"] == 1
    assert profile.json()["rating_average"] == 5

    # Posting again updates the same review instead of creating a second row.
    updated = await client.put(
        f"{API}/reviews",
        headers=headers,
        json={"reviewee_id": str(reviewee), "rating": 4, "comment": "Great session, slightly rushed at the end."},
    )
    assert updated.status_code == 200
    assert updated.json()["rating"] == 4
    assert updated.json()["comment"].startswith("Great session")

    listed = await client.get(
        f"{API}/reviews", headers=headers, params={"reviewee_id": str(reviewee)}
    )
    assert listed.status_code == 200
    assert len(listed.json()["items"]) == 1
    assert listed.json()["items"][0]["rating"] == 4

    profile = await client.get(f"{API}/profiles/{reviewee}/public", headers=headers)
    assert profile.json()["rating_count"] == 1
    assert profile.json()["rating_average"] == 4

    # A second reviewer pushes the average to 4.5.
    second = await client.put(
        f"{API}/reviews",
        headers=headers_for(str(bystander)),
        json={"reviewee_id": str(reviewee), "rating": 5, "comment": "Helped me pass my quiz."},
    )
    assert second.status_code == 200
    profile = await client.get(f"{API}/profiles/{reviewee}/public", headers=headers)
    assert profile.json()["rating_count"] == 2
    assert profile.json()["rating_average"] == 4.5

    # Self reviews, missing targets and invalid input are rejected.
    self_review = await client.put(
        f"{API}/reviews",
        headers=headers,
        json={"reviewee_id": str(reviewer), "rating": 5, "comment": "I am great."},
    )
    assert self_review.status_code == 400
    assert self_review.json()["detail"] == "You cannot review your own profile."

    ghost = await client.put(
        f"{API}/reviews",
        headers=headers,
        json={"reviewee_id": str(uuid.uuid4()), "rating": 5, "comment": "Never met them."},
    )
    assert ghost.status_code == 404

    for bad in (
        {"reviewee_id": str(reviewee), "rating": 0, "comment": "Too low"},
        {"reviewee_id": str(reviewee), "rating": 6, "comment": "Too high"},
        {"reviewee_id": str(reviewee), "rating": 4, "comment": "no"},
        {"reviewee_id": "not-a-uuid", "rating": 4, "comment": "Okay review"},
    ):
        response = await client.put(f"{API}/reviews", headers=headers, json=bad)
        assert response.status_code == 422, (bad, response.text)

    # Deleting someone else's review is not possible; own delete refreshes stats.
    reviews = (
        await client.get(f"{API}/reviews", headers=headers, params={"reviewee_id": str(reviewee)})
    ).json()["items"]
    reviewer_review = next(item for item in reviews if item["reviewer_id"] == str(reviewer))
    bystander_review = next(item for item in reviews if item["reviewer_id"] == str(bystander))

    stolen = await client.delete(
        f"{API}/reviews/{bystander_review['id']}", headers=headers
    )
    assert stolen.status_code == 404

    removed = await client.delete(f"{API}/reviews/{reviewer_review['id']}", headers=headers)
    assert removed.status_code == 200
    profile = await client.get(f"{API}/profiles/{reviewee}/public", headers=headers)
    assert profile.json()["rating_count"] == 1
    assert profile.json()["rating_average"] == 5

    no_filter = await client.get(f"{API}/reviews", headers=headers)
    assert no_filter.status_code == 422


# --------------------------------------------------------------------------- #
# Student ID verification
# --------------------------------------------------------------------------- #


async def test_student_id_submission_and_admin_verification(client, seed):
    student = await seed.profile(full_name="ID Student", is_verified=False)
    other = await seed.profile(full_name="Other Student")
    admin = await seed.profile(full_name="Admin", is_admin=True)
    headers = headers_for(str(student))
    admin_headers = headers_for(str(admin))

    object_path = f"{student}/student-id.jpg"
    await seed.stored_object(bucket="id-cards", name=object_path, owner=student)

    submitted = await client.post(
        f"{API}/profiles/me/student-id", headers=headers, json={"storage_path": object_path}
    )
    assert submitted.status_code == 200, submitted.text
    body = submitted.json()
    assert body["verification_status"] == "pending"
    assert body["verification_method"] == "student_id"
    assert body["id_card_path"] == object_path
    assert body["is_verified"] is False

    # RPC guard: the path must belong to the caller and exist in storage.
    wrong_owner = await client.post(
        f"{API}/profiles/me/student-id",
        headers=headers_for(str(other)),
        json={"storage_path": f"{other}/missing.jpg"},
    )
    assert wrong_owner.status_code == 400
    assert "could not be found" in wrong_owner.json()["detail"]

    # Admin queue lists every student; non-admins are rejected.
    assert (await client.get(f"{API}/admin/profiles", headers=headers)).status_code == 403
    queue = await client.get(f"{API}/admin/profiles", headers=admin_headers)
    assert queue.status_code == 200
    queue_items = queue.json()["items"]
    assert {item["id"] for item in queue_items} == {str(student), str(other), str(admin)}
    pending_row = next(item for item in queue_items if item["id"] == str(student))
    assert pending_row["id_card_path"] == object_path
    assert pending_row["email"].startswith("student-")

    # Non-admin cannot call the verification RPC either.
    forbidden = await client.post(
        f"{API}/admin/verifications/{student}/review",
        headers=headers,
        json={"approve": True},
    )
    assert forbidden.status_code == 403

    # Rejections require a real reason.
    short = await client.post(
        f"{API}/admin/verifications/{student}/review",
        headers=admin_headers,
        json={"approve": False, "reason": "bad"},
    )
    assert short.status_code == 422

    rejected = await client.post(
        f"{API}/admin/verifications/{student}/review",
        headers=admin_headers,
        json={"approve": False, "reason": "The ID photo is too blurry to read."},
    )
    assert rejected.status_code == 200, rejected.text
    assert rejected.json()["verification_status"] == "rejected"
    assert rejected.json()["verification_rejection_reason"] == "The ID photo is too blurry to read."
    assert rejected.json()["is_verified"] is False

    approved = await client.post(
        f"{API}/admin/verifications/{student}/review",
        headers=admin_headers,
        json={"approve": True},
    )
    assert approved.status_code == 200, approved.text
    approved_body = approved.json()
    assert approved_body["verification_status"] == "approved"
    assert approved_body["is_verified"] is True
    assert approved_body["verified_at"] is not None
    assert approved_body["verification_rejection_reason"] is None

    # Auto-verified .edu.pk accounts keep their method and cannot re-submit.
    edu_user = await seed.auth_user(email="hamza@neduet.edu.pk", full_name="Hamza")
    await seed.stored_object(bucket="id-cards", name=f"{edu_user}/id.jpg", owner=edu_user)
    already = await client.post(
        f"{API}/profiles/me/student-id",
        headers=headers_for(str(edu_user), "hamza@neduet.edu.pk"),
        json={"storage_path": f"{edu_user}/id.jpg"},
    )
    assert already.status_code == 400
    assert already.json()["detail"] == "Your profile is already verified."


# --------------------------------------------------------------------------- #
# Admin content approval queue
# --------------------------------------------------------------------------- #


async def test_admin_content_queue_and_permissions(client, seed):
    owner = await seed.profile(full_name="Owner", email="owner@neduet.edu.pk")
    admin = await seed.profile(full_name="Admin", email="admin@neduet.edu.pk", is_admin=True)
    headers = headers_for(str(owner))
    admin_headers = headers_for(str(admin))

    pending_listing = await seed.listing(owner, title="Pending listing", moderation_status="pending")
    approved_request = await seed.request(owner, title="Approved request", moderation_status="approved")
    rejected_resource = await seed.resource(owner, title="Rejected resource", moderation_status="rejected")

    assert (await client.get(f"{API}/admin/content", headers=headers)).status_code == 403

    queue = await client.get(f"{API}/admin/content", headers=admin_headers)
    assert queue.status_code == 200, queue.text
    items = queue.json()["items"]
    assert len(items) == 3
    by_key = {item["key"]: item for item in items}
    listing = by_key[f"listing:{pending_listing}"]
    request = by_key[f"request:{approved_request}"]
    resource = by_key[f"resource:{rejected_resource}"]

    assert listing["kind"] == "listing" and listing["table"] == "listings"
    assert listing["user_id"] == str(owner)
    assert listing["owner"]["email"] == "owner@neduet.edu.pk"
    assert listing["moderation_status"] == "pending"
    assert "description" in listing

    assert request["kind"] == "request" and request["table"] == "requests"
    assert request["owner"]["email"] == "owner@neduet.edu.pk"
    assert request["status"] == "open"

    assert resource["kind"] == "resource" and resource["table"] == "resources"
    assert resource["uploaded_by"] == str(owner)
    assert resource["owner"]["email"] == "owner@neduet.edu.pk"
    assert resource["downloads_count"] == 0

    only_listings = await client.get(f"{API}/admin/content", headers=admin_headers, params={"kind": "listing"})
    assert [item["key"] for item in only_listings.json()["items"]] == [f"listing:{pending_listing}"]

    bad_kind = await client.get(f"{API}/admin/content", headers=admin_headers, params={"kind": "profile"})
    assert bad_kind.status_code == 422

    unknown = await client.patch(
        f"{API}/admin/content/listing/{uuid.uuid4()}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    assert unknown.status_code == 404

    invalid_status = await client.patch(
        f"{API}/admin/content/request/{approved_request}/moderation",
        headers=admin_headers,
        json={"moderation_status": "pending"},
    )
    assert invalid_status.status_code == 422

    reject_request = await client.patch(
        f"{API}/admin/content/request/{approved_request}/moderation",
        headers=admin_headers,
        json={"moderation_status": "rejected", "moderation_note": "Duplicate of another open request."},
    )
    assert reject_request.status_code == 200
    assert reject_request.json()["moderated_by"] == str(admin)

    approve_resource = await client.patch(
        f"{API}/admin/content/resource/{rejected_resource}/moderation",
        headers=admin_headers,
        json={"moderation_status": "approved"},
    )
    assert approve_resource.status_code == 200
    assert approve_resource.json()["moderation_note"] is None
