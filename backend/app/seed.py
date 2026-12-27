import json
from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import (
    ActivityModel,
    FamilyEventModel,
    FamilyMembershipModel,
    FamilyTreeModel,
    InvitationModel,
    PersonModel,
    RelationshipModel,
    UserModel,
)
from app.security import hash_password


def _hours_ago(hours: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours)


def _days_ago(days: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=days)


def _birth_in_days(days_from_now: int, birth_year: int) -> str:
    target = datetime.now(timezone.utc) + timedelta(days=days_from_now)
    return f"{birth_year}-{target.month:02d}-{target.day:02d}"


def seed_database(db: Session) -> None:
    """Seed demo user, families, people, relationships, events, and invites once."""
    if db.query(UserModel).count() > 0:
        return

    demo_user = UserModel(
        id="user-1",
        full_name="Elena Whitaker",
        email="elena.whitaker@example.com",
        password_hash=hash_password("password123"),
        title="Family Archivist",
    )
    db.add(demo_user)
    db.flush()

    families = [
        FamilyTreeModel(
            id="fam-whitaker",
            name="The Whitaker Heritage",
            description="Four generations descended from Arthur and Clara Whitaker, originally settled in Vermont.",
            origin_location="Burlington, Vermont",
            accent_tone="forest",
            owner_id=demo_user.id,
            created_at=_days_ago(180),
            updated_at=_hours_ago(3),
        ),
        FamilyTreeModel(
            id="fam-mehta",
            name="Mehta & Rao Lineage",
            description="Maternal family archive tracing stories from Pune and Mysore across three generations.",
            origin_location="Pune, Maharashtra",
            accent_tone="gold",
            owner_id=demo_user.id,
            created_at=_days_ago(124),
            updated_at=_days_ago(2),
        ),
        FamilyTreeModel(
            id="fam-bennett",
            name="Bennett Coastal Branch",
            description="Maritime history, letters, and reunions from the coastal Bennett family in Maine.",
            origin_location="Portland, Maine",
            accent_tone="sage",
            owner_id=demo_user.id,
            created_at=_days_ago(62),
            updated_at=_days_ago(6),
        ),
    ]
    db.add_all(families)
    db.flush()

    db.add_all([
        FamilyMembershipModel(id="mem-1", family_id="fam-whitaker", user_id=demo_user.id, role="owner"),
        FamilyMembershipModel(id="mem-2", family_id="fam-mehta", user_id=demo_user.id, role="admin"),
        FamilyMembershipModel(id="mem-3", family_id="fam-bennett", user_id=demo_user.id, role="editor"),
    ])

    persons = [
        PersonModel(
            id="p-w1", family_id="fam-whitaker", full_name="Arthur Whitaker", gender="male",
            birth_date="1924-04-12", death_date="2001-11-08", birthplace="Montpelier, VT",
            occupation="Cabinetmaker", generation=1,
            biography="Master cabinetmaker known across northern Vermont for hand-cut maple dining tables and cedar chests.",
        ),
        PersonModel(
            id="p-w2", family_id="fam-whitaker", full_name="Clara Whitaker", gender="female",
            birth_date="1926-09-03", death_date="2008-05-19", birthplace="Rutland, VT",
            occupation="Schoolteacher", generation=1,
            biography="Devoted elementary schoolteacher who kept meticulous family journals and annotated photographs dating back to 1945.",
        ),
        PersonModel(
            id="p-w3", family_id="fam-whitaker", full_name="Thomas Whitaker", gender="male",
            birth_date=_birth_in_days(4, 1951), birthplace="Burlington, VT",
            occupation="Civil Engineer", generation=2,
            biography="Designed pedestrian bridges and town waterworks throughout New England.",
        ),
        PersonModel(id="p-w4", family_id="fam-whitaker", full_name="Margaret Whitaker", gender="female", birth_date="1953-07-22", birthplace="Boston, MA", occupation="Botanist", generation=2),
        PersonModel(id="p-w5", family_id="fam-whitaker", full_name="Evelyn Brooks", gender="female", birth_date="1955-02-14", birthplace="Burlington, VT", occupation="Librarian", generation=2),
        PersonModel(id="p-w14", family_id="fam-whitaker", full_name="Nora Whitaker", gender="female", birth_date="1958-11-19", birthplace="Burlington, VT", occupation="Painter", generation=2),
        PersonModel(id="p-w6", family_id="fam-whitaker", full_name="Daniel Whitaker", gender="male", birth_date=_birth_in_days(18, 1979), birthplace="Burlington, VT", occupation="Architect", generation=3),
        PersonModel(id="p-w7", family_id="fam-whitaker", full_name="Priya Whitaker", gender="female", birth_date="1981-08-30", birthplace="Pune, India", occupation="Pediatrician", generation=3),
        PersonModel(id="p-w8", family_id="fam-whitaker", full_name="Hannah Mercer", gender="female", birth_date="1983-05-11", birthplace="Burlington, VT", occupation="Journalist", generation=3),
        PersonModel(id="p-w9", family_id="fam-whitaker", full_name="Samuel Mercer", gender="male", birth_date="1982-10-02", birthplace="Concord, NH", occupation="Composer", generation=3),
        PersonModel(id="p-w10", family_id="fam-whitaker", full_name="Elena Whitaker", gender="female", birth_date=_birth_in_days(34, 2001), birthplace="Boston, MA", occupation="Archivist & Software Engineer", generation=4),
        PersonModel(id="p-w11", family_id="fam-whitaker", full_name="Lucas Whitaker", gender="male", birth_date="2004-06-15", birthplace="Boston, MA", occupation="Student", generation=4),
        PersonModel(id="p-w12", family_id="fam-whitaker", full_name="Maya Mercer", gender="female", birth_date=_birth_in_days(9, 2009), birthplace="Burlington, VT", generation=4),
        PersonModel(id="p-w13", family_id="fam-whitaker", full_name="Owen Mercer", gender="male", birth_date="2012-03-27", birthplace="Burlington, VT", generation=4),
        PersonModel(id="p-m1", family_id="fam-mehta", full_name="Raghav Mehta", gender="male", birth_date="1948-03-04", birthplace="Pune, India", occupation="Professor of History", generation=1),
        PersonModel(id="p-m2", family_id="fam-mehta", full_name="Meera Mehta", gender="female", birth_date=_birth_in_days(25, 1952), birthplace="Mysore, India", occupation="Classical Vocalist", generation=1),
        PersonModel(id="p-m3", family_id="fam-mehta", full_name="Vikram Mehta", gender="male", birth_date="1978-09-12", birthplace="Pune, India", occupation="Cardiologist", generation=2),
        PersonModel(id="p-m4", family_id="fam-mehta", full_name="Ananya Rao", gender="female", birth_date=_birth_in_days(12, 1980), birthplace="Bengaluru, India", occupation="Urban Planner", generation=2),
        PersonModel(id="p-m5", family_id="fam-mehta", full_name="Aarav Mehta", gender="male", birth_date="2008-04-21", birthplace="Bengaluru, India", generation=3),
        PersonModel(id="p-b1", family_id="fam-bennett", full_name="Henry Bennett", gender="male", birth_date="1942-05-06", death_date="2019-02-11", birthplace="Portland, ME", occupation="Harbor Master", generation=1),
        PersonModel(id="p-b2", family_id="fam-bennett", full_name="Ruth Bennett", gender="female", birth_date=_birth_in_days(41, 1945), birthplace="Bar Harbor, ME", occupation="Historian", generation=1),
    ]
    db.add_all(persons)
    db.flush()

    rels = [
        ("r-1", "fam-whitaker", "p-w1", "p-w2", "spouse"),
        ("r-2", "fam-whitaker", "p-w1", "p-w3", "parent_child"),
        ("r-3", "fam-whitaker", "p-w2", "p-w3", "parent_child"),
        ("r-4", "fam-whitaker", "p-w1", "p-w5", "parent_child"),
        ("r-5", "fam-whitaker", "p-w2", "p-w5", "parent_child"),
        ("r-14", "fam-whitaker", "p-w1", "p-w14", "parent_child"),
        ("r-15", "fam-whitaker", "p-w2", "p-w14", "parent_child"),
        ("r-6", "fam-whitaker", "p-w3", "p-w4", "spouse"),
        ("r-7", "fam-whitaker", "p-w3", "p-w6", "parent_child"),
        ("r-8", "fam-whitaker", "p-w4", "p-w6", "parent_child"),
        ("r-16", "fam-whitaker", "p-w3", "p-w8", "parent_child"),
        ("r-17", "fam-whitaker", "p-w4", "p-w8", "parent_child"),
        ("r-9", "fam-whitaker", "p-w6", "p-w7", "spouse"),
        ("r-10", "fam-whitaker", "p-w6", "p-w10", "parent_child"),
        ("r-11", "fam-whitaker", "p-w7", "p-w10", "parent_child"),
        ("r-12", "fam-whitaker", "p-w6", "p-w11", "parent_child"),
        ("r-13", "fam-whitaker", "p-w7", "p-w11", "parent_child"),
        ("r-18", "fam-whitaker", "p-w8", "p-w9", "spouse"),
        ("r-19", "fam-whitaker", "p-w8", "p-w12", "parent_child"),
        ("r-20", "fam-whitaker", "p-w9", "p-w12", "parent_child"),
        ("r-21", "fam-whitaker", "p-w8", "p-w13", "parent_child"),
        ("r-22", "fam-whitaker", "p-w9", "p-w13", "parent_child"),
        ("r-m1", "fam-mehta", "p-m1", "p-m2", "spouse"),
        ("r-m2", "fam-mehta", "p-m1", "p-m3", "parent_child"),
        ("r-m3", "fam-mehta", "p-m2", "p-m3", "parent_child"),
        ("r-m4", "fam-mehta", "p-m3", "p-m4", "spouse"),
        ("r-m5", "fam-mehta", "p-m3", "p-m5", "parent_child"),
        ("r-m6", "fam-mehta", "p-m4", "p-m5", "parent_child"),
        ("r-b1", "fam-bennett", "p-b1", "p-b2", "spouse"),
    ]
    db.add_all([
        RelationshipModel(id=rid, family_id=fid, source_person_id=src, target_person_id=tgt, type=typ)
        for rid, fid, src, tgt, typ in rels
    ])

    db.add_all([
        FamilyEventModel(
            id="ev-1", family_id="fam-whitaker", title="Arthur & Clara's Wedding",
            type="marriage", date="1949-06-18",
            description="Married at St. Paul's chapel in Burlington, Vermont.",
            related_person_ids_json=json.dumps(["p-w1", "p-w2"]),
        ),
        FamilyEventModel(
            id="ev-2", family_id="fam-whitaker", title="Annual Summer Reunion",
            type="reunion", date="2026-07-14",
            description="Three branches gathered at Lake Champlain for the 15th reunion.",
            related_person_ids_json=json.dumps(["p-w3", "p-w4", "p-w6", "p-w10"]),
        ),
    ])

    db.add_all([
        InvitationModel(
            id="inv-1", family_id="fam-whitaker", email="lucas.whitaker@example.com",
            role="editor", status="pending", invited_by="Elena Whitaker", sent_at=_hours_ago(14),
        ),
        InvitationModel(
            id="inv-2", family_id="fam-whitaker", email="hannah.mercer@example.com",
            role="editor", status="pending", invited_by="Elena Whitaker", sent_at=_days_ago(2),
        ),
        InvitationModel(
            id="inv-3", family_id="fam-mehta", email="vikram.mehta@example.com",
            role="admin", status="pending", invited_by="Elena Whitaker", sent_at=_days_ago(5),
        ),
        InvitationModel(
            id="inv-4", family_id="fam-whitaker", email="daniel.whitaker@example.com",
            role="admin", status="accepted", invited_by="Elena Whitaker", sent_at=_days_ago(30),
        ),
    ])

    db.add_all([
        ActivityModel(
            id="act-1", family_id="fam-whitaker", family_name="The Whitaker Heritage",
            actor_name="Elena Whitaker", actor_initials="EW",
            action="updated the biography of", target="Arthur Whitaker",
            timestamp=_hours_ago(3), category="member",
        ),
        ActivityModel(
            id="act-2", family_id="fam-whitaker", family_name="The Whitaker Heritage",
            actor_name="Elena Whitaker", actor_initials="EW",
            action="sent an editor invitation to", target="lucas.whitaker@example.com",
            timestamp=_hours_ago(14), category="invitation",
        ),
        ActivityModel(
            id="act-3", family_id="fam-mehta", family_name="Mehta & Rao Lineage",
            actor_name="Priya Whitaker", actor_initials="PW",
            action="added a historical note for", target="Raghav Mehta",
            timestamp=_days_ago(1), category="event",
        ),
    ])

    db.commit()
