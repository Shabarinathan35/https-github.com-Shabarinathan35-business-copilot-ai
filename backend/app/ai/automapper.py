"""Hybrid AI + similarity automapper for mapping org B2B/B2C items to MasterItems."""
from __future__ import annotations

import json
import re
from difflib import SequenceMatcher
from typing import Iterable

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai.llm import extract_json, get_provider
from app.core.config import settings
from app.models import MasterItem, OrgItemMapping

DEFAULT_MASTER_ITEMS: list[tuple[str, str, str, str, str, str]] = [
    ("Electronics", "MST-001", "Wireless Optical Mouse", "Peripherals", "pcs", "wireless mouse bluetooth ergonomic 2.4ghz optical"),
    ("Electronics", "MST-002", "Mechanical Keyboard", "Peripherals", "pcs", "mechanical keyboard tactile switches backlit usb"),
    ("Electronics", "MST-003", "USB-C Multiport Hub", "Accessories", "pcs", "usb-c hub dongle adapter hdmi ethernet pd"),
    ("Electronics", "MST-004", "Adjustable Laptop Stand", "Furniture", "pcs", "aluminum laptop stand riser ergonomic desk"),
    ("Electronics", "MST-005", "27-inch 4K IPS Monitor", "Displays", "unit", "27 inch 4k uhd ips monitor display screen"),
    ("Electronics", "MST-006", "1080p HD Webcam", "Peripherals", "pcs", "webcam full hd 1080p camera microphone video"),
    ("Electronics", "MST-007", "Noise-Cancelling Headphones", "Audio", "pcs", "anc wireless headphones over ear bluetooth mic"),
    ("Electronics", "MST-008", "XL Desk Mat", "Accessories", "pcs", "extended desk mat mouse pad microfiber"),
    ("Electronics", "MST-009", "HDMI 2.1 Cable 2m", "Cables", "pcs", "hdmi cable 2m 4k 8k braided cord"),
    ("Electronics", "MST-010", "Ergonomic Mesh Office Chair", "Furniture", "unit", "ergonomic office chair mesh lumbar support"),
    ("Electronics", "MST-011", "External NVMe SSD 1TB", "Storage", "pcs", "external ssd 1tb portable nvme usb-c drive"),
    ("Electronics", "MST-012", "Smart LED Desk Lamp", "Lighting", "pcs", "led desk lamp dimmable usb eye care"),
]

MULTI_BUSINESS_SEED_ITEMS: list[tuple[str, str, str, str, str, str]] = [
    *DEFAULT_MASTER_ITEMS,
    # Pharmacy
    ("Pharmacy", "PHM-S001", "Dolo 650mg Tablet", "Analgesic", "tablet", "dolo paracetamol 650mg tablet fever pain"),
    ("Pharmacy", "PHM-S002", "Augmentin 625mg Tablet", "Antibiotic", "tablet", "augmentin amoxicillin clavulanate 625mg tablet"),
    ("Pharmacy", "PHM-S003", "Azithral 500mg Tablet", "Antibiotic", "tablet", "azithral azithromycin 500mg tablet"),
    ("Pharmacy", "PHM-S004", "Pan-D 40mg Capsule", "Gastro", "capsule", "pan-d pantoprazole domperidone 40mg capsule"),
    ("Pharmacy", "PHM-S005", "Shelcal 500mg Tablet", "Supplement", "tablet", "shelcal calcium vitamin d3 500mg tablet"),
    ("Pharmacy", "PHM-S006", "Allegra 120mg Tablet", "Antihistamine", "tablet", "allegra fexofenadine 120mg tablet allergy"),
    ("Pharmacy", "PHM-S007", "Ascoril 100ml Syrup", "Respiratory", "syrup", "ascoril ambroxol terbutaline 100ml cough syrup"),
    ("Pharmacy", "PHM-S008", "Thyronorm 50mcg Tablet", "Thyroid", "tablet", "thyronorm levothyroxine 50mcg tablet"),
    # Grocery & FMCG
    ("Grocery", "GRC-001", "Aashirvaad Whole Wheat Atta 5kg", "Staples", "bag", "aashirvaad atta wheat flour 5kg chakki fresh"),
    ("Grocery", "GRC-002", "Tata Salt Vacuum Evaporated 1kg", "Staples", "pack", "tata salt iodized 1kg packet"),
    ("Grocery", "GRC-003", "Fortune Sunlite Sunflower Oil 1L", "Oils", "pouch", "fortune sunflower refined cooking oil 1l litre"),
    ("Grocery", "GRC-004", "Amul Taaza Toned Milk 1L", "Dairy", "tetra", "amul taaza toned milk 1l tetra pack"),
    ("Grocery", "GRC-005", "Maggi 2-Minute Masala Noodles 70g", "Instant Food", "pack", "maggi noodles masala 70g instant"),
    ("Grocery", "GRC-006", "Bru Instant Coffee Jar 100g", "Beverages", "jar", "bru instant coffee jar 100g"),
    ("Grocery", "GRC-007", "Red Label Tea 500g", "Beverages", "pack", "brooke bond red label tea leaves 500g"),
    ("Grocery", "GRC-008", "Colgate Strong Teeth Toothpaste 200g", "Personal Care", "tube", "colgate strong teeth toothpaste 200g"),
    # Hardware & Industrial
    ("Hardware", "HRD-001", "Bosch 13mm Impact Drill Kit", "Power Tools", "set", "bosch impact drill 13mm electric kit"),
    ("Hardware", "HRD-002", "Taparia Combination Plier 8 inch", "Hand Tools", "pcs", "taparia combination plier 8 inch steel"),
    ("Hardware", "HRD-003", "Asian Paints Apex Ultima 10L", "Paints", "bucket", "asian paints apex ultima exterior emulsion 10l"),
    ("Hardware", "HRD-004", "Fevicol SH Synthetic Adhesive 1kg", "Adhesives", "jar", "fevicol sh wood glue adhesive 1kg"),
    ("Hardware", "HRD-005", "Havells 1.5 sqmm Copper Wire 90m", "Electrical", "coil", "havells flame retardant copper wire 1.5sqmm 90m"),
    # Apparel & Retail
    ("Apparel", "APP-001", "Cotton Crew Neck T-Shirt Black L", "Tops", "pcs", "mens cotton crew neck tee tshirt black large"),
    ("Apparel", "APP-002", "Slim Fit Indigo Denim Jeans 32", "Bottoms", "pcs", "denim jeans slim fit indigo blue waist 32"),
    ("Apparel", "APP-003", "Oxford Button-Down Shirt White M", "Formal", "pcs", "oxford formal shirt white cotton medium"),
    ("Apparel", "APP-004", "Running Mesh Sneakers Size 9", "Footwear", "pair", "sports running mesh shoes sneakers size 9"),
]

_SYNONYMS = {
    "wl": "wireless",
    "wless": "wireless",
    "kb": "keyboard",
    "kbd": "keyboard",
    "mon": "monitor",
    "disp": "display",
    "usbc": "usb c",
    "usb-c": "usb c",
    "ergo": "ergonomic",
    "anc": "noise cancelling",
    "hd": "1080p",
    "fhd": "1080p",
    "uhd": "4k",
    "blk": "black",
    "ea": "pcs",
    "each": "pcs",
    "unit": "pcs",
    "units": "pcs",
    "box": "pcs",
    # Pharmacy dosage forms & abbreviations
    "tab": "tablet",
    "tabs": "tablet",
    "tbl": "tablet",
    "tablet": "tablet",
    "tablets": "tablet",
    "cap": "capsule",
    "caps": "capsule",
    "capsule": "capsule",
    "capsules": "capsule",
    "syp": "syrup",
    "syr": "syrup",
    "liq": "syrup",
    "syrup": "syrup",
    "susp": "suspension",
    "suspension": "suspension",
    "inj": "injection",
    "injection": "injection",
    "oint": "ointment",
    "ointment": "ointment",
    "drp": "drops",
    "drop": "drops",
    "drops": "drops",
    "spr": "spray",
    "spray": "spray",
    "sol": "solution",
    "soln": "solution",
}

_NOISE_TOKENS = {"mg", "mcg", "ml", "gm", "g", "pcs", "strip", "pack", "1x10", "b2b"}


def ensure_default_master_items(db: Session) -> list[MasterItem]:
    existing = list(db.scalars(select(MasterItem).order_by(MasterItem.master_code).limit(1)))
    if existing:
        return list(db.scalars(select(MasterItem).order_by(MasterItem.master_code)))
    created = [
        MasterItem(business_category=bcat, master_code=code, name=name, category=cat, unit=unit, description=desc)
        for bcat, code, name, cat, unit, desc in DEFAULT_MASTER_ITEMS
    ]
    db.add_all(created)
    db.commit()
    for item in created:
        db.refresh(item)
    return created


def seed_multi_business_catalog(db: Session) -> dict:
    existing_codes = set(db.scalars(select(MasterItem.master_code)))
    to_add = [
        MasterItem(business_category=bcat, master_code=code, name=name, category=cat, unit=unit, description=desc)
        for bcat, code, name, cat, unit, desc in MULTI_BUSINESS_SEED_ITEMS
        if code not in existing_codes
    ]
    if to_add:
        db.bulk_save_objects(to_add)
        db.commit()
    return {"added": len(to_add), "skipped": len(MULTI_BUSINESS_SEED_ITEMS) - len(to_add)}


def _tokens(text: str) -> set[str]:
    # Split attached number+unit like 650mg -> 650 mg, 50mcg -> 50 mcg, 100ml -> 100 ml
    normalized = re.sub(r"(\d+(?:\.\d+)?)\s*(mg|mcg|ml|gm|g|s)\b", r"\1 \2", (text or "").lower())
    raw = re.findall(r"[a-z0-9]+", normalized)
    out: set[str] = set()
    for tok in raw:
        mapped = _SYNONYMS.get(tok, tok)
        for part in mapped.split():
            if part not in _NOISE_TOKENS:
                out.add(part)
    return out


def score_candidate(org_item: OrgItemMapping, master: MasterItem) -> tuple[float, str]:
    org_name_toks = _tokens(org_item.source_name)
    org_all_toks = org_name_toks | _tokens(org_item.source_category) | _tokens(org_item.source_description) | _tokens(org_item.source_unit)

    mst_name_toks = _tokens(master.name)
    mst_all_toks = mst_name_toks | _tokens(master.category) | _tokens(master.description) | _tokens(master.unit)

    if not org_name_toks or not mst_name_toks:
        return 0.0, "Insufficient text to compare"

    name_overlap = len(org_name_toks & mst_name_toks) / max(1, len(org_name_toks | mst_name_toks))
    full_overlap = len(org_all_toks & mst_all_toks) / max(1, len(org_all_toks | mst_all_toks))
    seq_ratio = SequenceMatcher(
        None,
        " ".join(sorted(org_name_toks)),
        " ".join(sorted(mst_name_toks)),
    ).ratio()

    cat_bonus = 0.06 if org_item.source_category and org_item.source_category.strip().lower() == master.category.lower() else 0.0
    shared_nums = {t for t in (org_name_toks & mst_name_toks) if t.isdigit()}
    strength_bonus = 0.08 if shared_nums else 0.0

    score = min(1.0, round(0.52 * name_overlap + 0.22 * full_overlap + 0.26 * seq_ratio + cat_bonus + strength_bonus, 3))

    shared = sorted(org_all_toks & mst_all_toks)
    reason = f"Matched tokens: {', '.join(shared[:5])}" if shared else "Fuzzy name similarity"
    return score, reason


def _llm_refine(org_item: OrgItemMapping, candidates: list[tuple[MasterItem, float, str]]) -> tuple[MasterItem | None, float, str] | None:
    if settings.llm_provider == "fake" or not candidates:
        return None
    cand_lines = "\n".join(
        f"- {m.master_code}: {m.name} (category={m.category}, unit={m.unit}, desc={m.description})"
        for m, _, _ in candidates
    )
    system = (
        "You are an enterprise catalog AI mapper for B2B and B2C items. "
        'Return ONLY JSON: {"master_code": "<code or null>", "confidence": 0.0-1.0, "reason": "<short reason>"}.'
    )
    user = (
        f"Org item ({org_item.business_type}): sku={org_item.source_sku}, name={org_item.source_name}, "
        f"category={org_item.source_category}, unit={org_item.source_unit}, desc={org_item.source_description}\n"
        f"Candidate master items:\n{cand_lines}"
    )
    try:
        raw = get_provider().complete(system, user)
        data = extract_json(raw)
        code = data.get("master_code")
        conf = float(data.get("confidence", 0.0))
        reason = str(data.get("reason") or "AI semantic match")
        if not code:
            return None, max(0.0, min(1.0, conf)), reason
        by_code = {m.master_code: m for m, _, _ in candidates}
        picked = by_code.get(str(code))
        if picked is None:
            return None
        return picked, max(0.0, min(1.0, conf)), f"AI: {reason}"
    except Exception:
        return None


def _build_token_index(master_items: list[MasterItem]) -> dict[str, list[int]]:
    index: dict[str, list[int]] = {}
    for pos, m in enumerate(master_items):
        toks = _tokens(m.name) | _tokens(m.description) | _tokens(m.unit)
        for t in toks:
            index.setdefault(t, []).append(pos)
    return index


def _top_candidates(item: OrgItemMapping, master_items: list[MasterItem], index: dict[str, list[int]], limit: int = 40) -> list[MasterItem]:
    if len(master_items) <= limit:
        return master_items
    q_toks = _tokens(item.source_name) | _tokens(item.source_description) | _tokens(item.source_unit)
    hits: dict[int, int] = {}
    for t in q_toks:
        for pos in index.get(t, ()):
            hits[pos] = hits.get(pos, 0) + 1
    if not hits:
        return master_items[:limit]
    top_pos = sorted(hits.keys(), key=lambda p: hits[p], reverse=True)[:limit]
    return [master_items[p] for p in top_pos]


def map_org_items(db: Session, org_items: Iterable[OrgItemMapping], master_items: list[MasterItem]) -> dict:
    auto_mapped = needs_review = unmapped = 0
    items_list = list(org_items)
    if not items_list:
        return {"auto_mapped": 0, "needs_review": 0, "unmapped": 0}

    # Build category-scoped inverted indices so items map strictly within their selected business category
    by_bcat: dict[str, list[MasterItem]] = {}
    for m in master_items:
        key = (m.business_category or "General").strip().lower()
        by_bcat.setdefault(key, []).append(m)

    indices: dict[str, dict[str, list[int]]] = {}
    all_index: dict[str, list[int]] | None = None

    for item in items_list:
        bcat_key = (item.business_category or "").strip().lower()
        if bcat_key and bcat_key != "all" and bcat_key in by_bcat:
            scoped_masters = by_bcat[bcat_key]
            if bcat_key not in indices:
                indices[bcat_key] = _build_token_index(scoped_masters)
            index = indices[bcat_key]
        else:
            scoped_masters = master_items
            if all_index is None:
                all_index = _build_token_index(master_items)
            index = all_index

        candidates = _top_candidates(item, scoped_masters, index)
        scored = sorted(
            ((m, *score_candidate(item, m)) for m in candidates),
            key=lambda x: x[1],
            reverse=True,
        )[:5]

        best_master: MasterItem | None = None
        best_score = 0.0
        best_reason = "No matching master item found"

        if scored:
            top_m, top_score, top_reason = scored[0]
            ai_pick = _llm_refine(item, scored)
            if ai_pick is not None:
                best_master, best_score, best_reason = ai_pick
            else:
                best_master, best_score, best_reason = top_m, top_score, top_reason

        if best_master is not None and best_score >= 0.72:
            item.master_item_id = best_master.id
            item.confidence = round(best_score, 3)
            item.mapping_status = "auto_mapped"
            item.match_reason = best_reason
            auto_mapped += 1
        elif best_master is not None and best_score >= 0.38:
            item.master_item_id = best_master.id
            item.confidence = round(best_score, 3)
            item.mapping_status = "needs_review"
            item.match_reason = best_reason
            needs_review += 1
        else:
            item.master_item_id = None
            item.confidence = round(best_score, 3)
            item.mapping_status = "unmapped"
            item.match_reason = best_reason if best_score > 0 else "No close master item match"
            unmapped += 1

    db.commit()
    return {
        "auto_mapped": auto_mapped,
        "needs_review": needs_review,
        "unmapped": unmapped,
    }
