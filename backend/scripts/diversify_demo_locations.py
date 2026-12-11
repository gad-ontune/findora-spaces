"""Spread the demo listings across Kenyan towns instead of one launch market.

Run from the backend directory with the virtualenv active:

    python -m scripts.diversify_demo_locations

It is safe to run more than once: listings are matched by their original demo
title (or the already-localised title) and the "Central" neighbourhood of each
target town is reused when it already exists.
"""

from __future__ import annotations

from decimal import Decimal

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models import Neighbourhood, Property, PropertyLocation, SavedSearch, Town, User, UserProfile
from app.seed import PROPERTIES
from app.services.location_service import point_wkt


def central_neighbourhood(db, town: Town) -> Neighbourhood:
    slug = f"{town.slug}-central"
    hood = db.execute(
        select(Neighbourhood).where(Neighbourhood.town_id == town.id, Neighbourhood.slug == slug)
    ).scalar_one_or_none()
    if hood is None:
        hood = Neighbourhood(
            town_id=town.id,
            name=f"{town.name} Central",
            slug=slug,
            latitude=town.latitude,
            longitude=town.longitude,
            geom=point_wkt(float(town.latitude), float(town.longitude)),
            description=f"Central commercial and residential area of {town.name}.",
        )
        db.add(hood)
        db.flush()
    return hood


def main() -> None:
    with SessionLocal() as db:
        towns = db.execute(select(Town)).scalars().all()
        by_name = {}
        for town in towns:
            by_name.setdefault(town.name, town)
        hoods = {name: central_neighbourhood(db, town) for name, town in by_name.items()}

        updated = 0
        missing = []
        for data in PROPERTIES:
            town_name = data.get("town")
            if not town_name:
                continue
            town = by_name.get(town_name)
            if town is None:
                missing.append((data["key"], town_name))
                continue
            hood = hoods[town_name]
            original = data["title"]
            localised = original.replace("Kehancha", town.name)
            prop = db.execute(
                select(Property).where(Property.title.in_([original, localised]))
            ).scalar_one_or_none()
            if prop is None:
                missing.append((data["key"], "property row"))
                continue
            location = prop.location
            if location is None:
                continue

            def localise(value: str) -> str:
                return value.replace("Kehancha", town.name)

            prop.title = localise(original)
            prop.description = localise(data["description"])
            location.town_id = town.id
            location.neighbourhood_id = hood.id
            location.locality_id = None
            location.landmark_id = None
            lat = float(hood.latitude) + data["offset"][0]
            lng = float(hood.longitude) + data["offset"][1]
            public_lat = round(lat + 0.0018, 6)
            public_lng = round(lng - 0.0012, 6)
            location.address_line = f"{hood.name}, {town.name}"
            location.latitude_private = Decimal(str(round(lat, 6)))
            location.longitude_private = Decimal(str(round(lng, 6)))
            location.latitude_public = Decimal(str(public_lat))
            location.longitude_public = Decimal(str(public_lng))
            location.geom_private = point_wkt(lat, lng)
            location.geom_public = point_wkt(public_lat, public_lng)
            location.directions = (
                f"From {town.name} town centre, follow the main access road towards {hood.name}. "
                "Exact directions are shared after a viewing is confirmed."
            )
            updated += 1

        # Seeker-side demo copy should not be pinned to one town either.
        for search in db.execute(select(SavedSearch)).scalars().all():
            if search.filters and "kehancha-044" in search.filters:
                search.filters = search.filters.replace("kehancha-044", "nairobi-047")

        landlord = db.execute(select(User).where(User.email == "landlord@findora.co.ke")).scalar_one_or_none()
        if landlord is not None:
            profile = db.execute(
                select(UserProfile).where(UserProfile.user_id == landlord.id)
            ).scalar_one_or_none()
            if profile and profile.bio:
                profile.bio = profile.bio.replace("in Kehancha", "across Kenya")

        db.commit()
        print(f"Updated {updated} demo listings across {len(hoods)} towns.")
        if missing:
            print("Not updated:", missing)


if __name__ == "__main__":
    main()
