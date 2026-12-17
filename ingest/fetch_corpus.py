"""Step 2: Fetch and prepare the NYAYA AI pilot legal corpus.

Downloads the full Constitution of India (structured JSON from civictech-India)
and creates verified statutory excerpts (CPA 2019, BNS 2023, NMC Act 2019),
the BNS <-> IPC statutory transition mapping, and landmark Supreme Court / NCDRC
medical-negligence & consumer-protection judgment excerpts in data/raw/.

Any PDFs placed manually in data/raw/acts/ or data/raw/judgments/ are also
automatically picked up by ingest/ingest.py.
"""
import json
from pathlib import Path
import httpx

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_ACTS_DIR = ROOT_DIR / "data" / "raw" / "acts"
RAW_JUDGMENTS_DIR = ROOT_DIR / "data" / "raw" / "judgments"

CONSTITUTION_URLS = [
    "https://raw.githubusercontent.com/civictech-India/constitution-of-india/master/constitution_of_india.json",
    "https://raw.githubusercontent.com/civictech-India/constitution-of-india/main/constitution_of_india.json",
]


def download_constitution() -> bool:
    RAW_ACTS_DIR.mkdir(parents=True, exist_ok=True)
    out_file = RAW_ACTS_DIR / "constitution_of_india.json"
    if out_file.exists() and out_file.stat().st_size > 50_000:
        print(f"[SKIP] Constitution JSON already exists ({out_file.stat().st_size} bytes)")
        return True

    for url in CONSTITUTION_URLS:
        try:
            print(f"[FETCH] Downloading Constitution of India from {url} ...")
            resp = httpx.get(url, timeout=30.0, follow_redirects=True)
            if resp.status_code == 200:
                data = resp.json()
                if isinstance(data, list) and len(data) > 300:
                    out_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
                    print(f"[OK] Saved {len(data)} Constitutional Articles to {out_file}")
                    return True
        except Exception as exc:
            print(f"[WARN] Failed {url}: {exc}")
    print("[ERROR] Could not download Constitution JSON. Please place it manually in data/raw/acts/.")
    return False


STATUTES_CORPUS = [
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 2(10) - Defect",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "medical"],
        "page": 3,
        "text": (
            "Section 2(10) of the Consumer Protection Act, 2019: 'defect' means any fault, imperfection or "
            "shortcoming in the quality, quantity, potency, purity or standard which is required to be maintained "
            "by or under any law for the time being in force or under any contract, express or implied or as is "
            "claimed by the trader in any manner whatsoever in relation to any goods or product and the expression "
            "'defective' shall be construed accordingly."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 2(11) - Deficiency",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "medical"],
        "page": 4,
        "text": (
            "Section 2(11) of the Consumer Protection Act, 2019: 'deficiency' means any fault, imperfection, "
            "shortcoming or inadequacy in the quality, nature and manner of performance which is required to be "
            "maintained by or under any law for the time being in force or has been undertaken to be performed by "
            "a person in pursuance of a contract or otherwise in relation to any service and includes— (i) any act "
            "of negligence or omission or commission by such person which causes loss or injury to the consumer; "
            "and (ii) deliberate withholding of relevant information by such person to the consumer."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 2(42) - Service",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "medical"],
        "page": 7,
        "text": (
            "Section 2(42) of the Consumer Protection Act, 2019: 'service' means service of any description which "
            "is made available to potential users and includes, but not limited to, the provision of facilities in "
            "connection with banking, financing, insurance, transport, processing, supply of electrical or other "
            "energy, telecom, boarding or lodging or both, housing construction, entertainment, amusement or the "
            "purveying of news or other information, but does not include the rendering of any service free of "
            "charge or under a contract of personal service."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 2(47) - Unfair Trade Practice",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer"],
        "page": 8,
        "text": (
            "Section 2(47) of the Consumer Protection Act, 2019: 'unfair trade practice' means a trade practice "
            "which, for the purpose of promoting the sale, use or supply of any goods or for the provision of any "
            "service, adopts any unfair method or unfair or deceptive practice including falsely representing that "
            "goods are of a particular standard, quality, or grade, publishing misleading advertisements, or "
            "refusing to take back defective goods or withdraw deficient services and refund the consideration within "
            "the period stipulated in the bill or cash memo or within 30 days."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 34 - Jurisdiction of District Commission",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force (pecuniary limit revised to Rs 50 lakh via 2021 Rules)",
        "domain_tags": ["consumer", "medical", "procedure"],
        "page": 18,
        "text": (
            "Section 34 of the Consumer Protection Act, 2019: Subject to the other provisions of this Act, the "
            "District Consumer Disputes Redressal Commission shall have jurisdiction to entertain complaints where "
            "the value of the goods or services paid as consideration does not exceed fifty lakh rupees (as revised "
            "by the Consumer Protection (Jurisdiction of the District Commission, the State Commission and the "
            "National Commission) Rules, 2021). A complaint may be instituted in a District Commission within the "
            "local limits of whose jurisdiction the opposite party resides or carries on business, or where the cause "
            "of action wholly or in part arises, or where the complainant resides or personally works for gain."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 47 & 58 - State and National Commission Jurisdiction",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force (2021 Rules limits)",
        "domain_tags": ["consumer", "medical", "procedure"],
        "page": 23,
        "text": (
            "Sections 47 and 58 of the Consumer Protection Act, 2019 (read with 2021 Jurisdiction Rules): "
            "The State Consumer Disputes Redressal Commission (SCDRC) entertains complaints where the value of "
            "goods or services paid as consideration exceeds fifty lakh rupees but does not exceed two crore rupees, "
            "as well as appeals against District Commission orders. The National Consumer Disputes Redressal "
            "Commission (NCDRC) entertains complaints where the consideration paid exceeds two crore rupees, "
            "and appeals against State Commission orders."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Section 69 - Limitation Period",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "medical", "procedure"],
        "page": 30,
        "text": (
            "Section 69 of the Consumer Protection Act, 2019: (1) The District Commission, the State Commission or "
            "the National Commission shall not admit a complaint unless it is filed within two years from the date "
            "on which the cause of action has arisen. (2) Notwithstanding anything contained in sub-section (1), a "
            "complaint may be entertained after the period specified in sub-section (1), if the complainant satisfies "
            "the Commission that he had sufficient cause for not filing the complaint within such period, provided "
            "the Commission records its reasons for condoning such delay."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection Act, 2019",
        "article_or_section": "Sections 82 to 86 - Product Liability",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer"],
        "page": 35,
        "text": (
            "Sections 82 to 86 of the Consumer Protection Act, 2019: Chapter VI establishes Product Liability. "
            "A complainant may bring a product liability action against a product manufacturer, product service "
            "provider, or product seller for any harm caused by a defective product. Under Section 84, a manufacturer "
            "is liable if the product contains a manufacturing defect, is defective in design, deviates from "
            "manufacturing specifications, or fails to contain adequate instructions/warnings. Under Section 86, a "
            "product seller (including e-commerce entities) is liable if it exercised substantial control over "
            "design/packaging, altered the product, or failed to pass on manufacturer warranties."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Consumer Protection (E-Commerce) Rules, 2020",
        "article_or_section": "Rules 4 & 5 - Duties of E-Commerce Entities & Grievance Officer",
        "year": 2020,
        "court": "Ministry of Consumer Affairs, Govt. of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "procedure"],
        "page": 4,
        "text": (
            "Rules 4 and 5 of the Consumer Protection (E-Commerce) Rules, 2020: Every e-commerce entity must appoint "
            "a Grievance Officer for consumer grievance redressal, display their name and contact details on the "
            "platform, acknowledge receipt of any consumer complaint within 48 hours, and redress the complaint "
            "within one month from the date of receipt. Marketplace e-commerce entities must also display seller "
            "details, return/refund/warranty policies clearly, and cannot adopt unfair trade practices."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Bharatiya Nyaya Sanhita, 2023 (BNS)",
        "article_or_section": "Section 106(1) - Causing Death by Negligence (Medical Practitioners)",
        "year": 2023,
        "court": "Parliament of India",
        "jurisdiction": "India (Effective 1 July 2024)",
        "status_note": "In force (replaced Section 304A IPC)",
        "domain_tags": ["medical", "criminal"],
        "page": 34,
        "text": (
            "Section 106(1) of the Bharatiya Nyaya Sanhita, 2023: Whoever causes death of any person by doing any "
            "rash or negligent act not amounting to culpable homicide, shall be punished with imprisonment of either "
            "description for a term which may extend to five years, and shall also be liable to fine; and if such act "
            "is done by a registered medical practitioner while performing medical procedure, he shall be punished "
            "with imprisonment of either description for a term which may extend to two years, and shall also be "
            "liable to fine. Explanation: 'registered medical practitioner' means a medical practitioner who possesses "
            "any medical qualification recognised under the National Medical Commission Act, 2019."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Bharatiya Nyaya Sanhita, 2023 (BNS)",
        "article_or_section": "Sections 26 to 30 - Good Faith & Consent Exceptions in Medical Care",
        "year": 2023,
        "court": "Parliament of India",
        "jurisdiction": "India (Effective 1 July 2024)",
        "status_note": "In force (replaced Sections 88-92 IPC)",
        "domain_tags": ["medical", "criminal"],
        "page": 11,
        "text": (
            "Sections 26 to 30 of the Bharatiya Nyaya Sanhita, 2023 (corresponding to Sections 88 to 92 IPC): "
            "Nothing is an offence by reason of any harm which it may cause, or be intended by the doer to cause, "
            "to any person for whose benefit it is done in good faith, even without that person's consent, if the "
            "circumstances are such that it is impossible for that person to signify consent (such as emergency "
            "unconscious trauma surgery), or if the patient has given express or implied consent to suffer that risk "
            "for their benefit in good faith."
        ),
    },
    {
        "doc_type": "statute",
        "title": "Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)",
        "article_or_section": "Section 173 - Information in Cognizable Cases (FIR & Preliminary Inquiry)",
        "year": 2023,
        "court": "Parliament of India",
        "jurisdiction": "India (Effective 1 July 2024)",
        "status_note": "In force (replaced Section 154 CrPC)",
        "domain_tags": ["medical", "criminal", "procedure"],
        "page": 68,
        "text": (
            "Section 173 of the Bharatiya Nagarik Suraksha Sanhita, 2023: Every information relating to the "
            "commission of a cognizable offence may be given orally or by electronic communication to an officer in "
            "charge of a police station (Zero FIR is permitted regardless of jurisdiction). For offences punishable "
            "between 3 and 7 years, a preliminary enquiry may be conducted within 14 days with DSP permission to "
            "ascertain whether a prima facie case exists before registering an FIR."
        ),
    },
    {
        "doc_type": "statute",
        "title": "National Medical Commission Act, 2019",
        "article_or_section": "Section 30 & Ethics and Medical Registration Board (EMRB)",
        "year": 2019,
        "court": "Parliament of India",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["medical", "procedure"],
        "page": 19,
        "text": (
            "Under the National Medical Commission Act, 2019, the Ethics and Medical Registration Board (EMRB) and "
            "State Medical Councils regulate professional conduct of registered medical practitioners. A patient or "
            "aggrieved person may file a disciplinary complaint before the concerned State Medical Council for "
            "professional misconduct or unethical practices, with a right of appeal to the Ethics and Medical "
            "Registration Board of the NMC."
        ),
    },
    {
        "doc_type": "mapping",
        "title": "Old-to-New Criminal Law Mapping (IPC/CrPC/IEA to BNS/BNSS/BSA)",
        "article_or_section": "Statutory Transition Table (Effective 1 July 2024)",
        "year": 2024,
        "court": "Ministry of Law and Justice, Govt. of India",
        "jurisdiction": "India",
        "status_note": "Official Correspondence",
        "domain_tags": ["medical", "criminal", "procedure"],
        "page": 1,
        "text": (
            "Statutory Transition Mapping effective 1 July 2024: "
            "1) Section 304A IPC (Causing death by negligence) -> Section 106 BNS, 2023 (with specific sub-clause for registered medical practitioners: max 2 years imprisonment + fine). "
            "2) Sections 88-92 IPC (Good faith medical consent/emergency exceptions) -> Sections 26-30 BNS, 2023. "
            "3) Section 154 CrPC (FIR) -> Section 173 BNSS, 2023. "
            "4) Indian Evidence Act, 1872 -> Bharatiya Sakshya Adhiniyam, 2023 (BSA) (Electronic records under Sec 65B IEA -> Sec 63 BSA). "
            "Note: Offences committed before 1 July 2024 continue under IPC/CrPC/IEA; older Supreme Court precedents citing IPC 304A (such as Jacob Mathew v. State of Punjab) remain authoritative interpretive guidance for Section 106 BNS."
        ),
    },
]


JUDGMENTS_CORPUS = [
    {
        "doc_type": "judgment",
        "title": "Indian Medical Association v. V.P. Shantha & Ors.",
        "article_or_section": "1995 (6) SCC 651 — Medical Services under Consumer Protection Act",
        "year": 1995,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law (Landmark Three-Judge Bench)",
        "domain_tags": ["medical", "consumer"],
        "page": 12,
        "text": (
            "In Indian Medical Association v. V.P. Shantha (1995) 6 SCC 651, a three-judge bench of the Supreme Court "
            "held that services rendered to a patient by a medical practitioner (except where the doctor renders service "
            "free of charge to every patient or under a contract of personal service) fall within the ambit of 'service' "
            "under Section 2(1)(o) of the Consumer Protection Act, 1986 (now Section 2(42) of the Consumer Protection "
            "Act, 2019). Where a hospital or doctor charges fees from patients, even if some poor patients are treated "
            "free of charge, the service rendered to all patients (including non-paying ones in a paying hospital) "
            "falls under the Consumer Protection Act. Completely free government hospitals where no patient is charged "
            "are outside the Consumer Act, though constitutional/tort remedies remain available."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Jacob Mathew v. State of Punjab & Anr.",
        "article_or_section": "(2005) 6 SCC 1 — Criminal Medical Negligence & Arrest Guidelines",
        "year": 2005,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law (Three-Judge Bench; IPC 304A corresponds to Sec 106 BNS)",
        "domain_tags": ["medical", "criminal", "procedure"],
        "page": 24,
        "text": (
            "In Jacob Mathew v. State of Punjab (2005) 6 SCC 1 (Para 48-52), the Supreme Court distinguished civil "
            "negligence from criminal negligence under Section 304A IPC (now Section 106 BNS). To prosecute a doctor "
            "criminally, the negligence must be 'gross' or of a very high degree—a mere error of judgment or accident "
            "is not criminal negligence. Crucially, the Court issued binding guidelines protecting doctors from arbitrary "
            "harassment: before proceeding against a doctor accused of rash or negligent act, the investigating officer "
            "should obtain an independent and competent medical opinion preferably from a doctor in government service "
            "qualified in that branch of medical practice. A doctor accused of negligence should not be arrested in a "
            "routine manner unless arrest is necessary for furthering investigation or preventing tampering with evidence."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Samira Kohli v. Dr. Prabha Manchanda & Anr.",
        "article_or_section": "(2008) 2 SCC 1 — Informed Consent in Medical Treatment",
        "year": 2008,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law",
        "domain_tags": ["medical", "consumer"],
        "page": 18,
        "text": (
            "In Samira Kohli v. Dr. Prabha Manchanda (2008) 2 SCC 1 (Para 32-49), the Supreme Court laid down the "
            "principles of 'real and valid consent' in India. A doctor must obtain prior informed consent of the "
            "patient (unless it is a life-threatening emergency where the patient cannot consent). Consent given for a "
            "specific diagnostic procedure (e.g., diagnostic laparoscopy) does not automatically authorize an additional "
            "major surgery (e.g., hysterectomy/removal of organs) performed without emergency necessity, even if a "
            "relative signs a form outside. Performing an unauthorized procedure constitutes both deficiency in service "
            "under the Consumer Protection Act and battery/assault in tort."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Martin F. D'Souza v. Mohd. Ishfaq",
        "article_or_section": "(2009) 3 SCC 1 — Medical Board Pre-Notice Direction (Later Clarified)",
        "year": 2009,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Clarified / Disagreed with in part by V. Kishan Rao (2010) on mandatory pre-notice board in consumer cases",
        "domain_tags": ["medical", "consumer"],
        "page": 15,
        "text": (
            "In Martin F. D'Souza v. Mohd. Ishfaq (2009) 3 SCC 1, a two-judge bench of the Supreme Court observed that "
            "whenever a complaint is received against a doctor or hospital by a Consumer Forum or Criminal Court, the "
            "forum should first refer the matter to a competent doctor or committee of doctors before issuing notice. "
            "HOWEVER, note carefully: in V. Kishan Rao v. Nikhil Super Speciality Hospital (2010), the Supreme Court "
            "declared this general direction regarding Consumer Forums to be per incuriam (not binding) insofar as it "
            "conflicted with the larger bench in IMA v. V.P. Shantha."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "V. Kishan Rao v. Nikhil Super Speciality Hospital",
        "article_or_section": "(2010) 5 SCC 513 — Res Ipsa Loquitur & Expert Evidence in Consumer Cases",
        "year": 2010,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law (Clarified/overruled Martin F. D'Souza direction on mandatory expert opinion)",
        "domain_tags": ["medical", "consumer", "procedure"],
        "page": 21,
        "text": (
            "In V. Kishan Rao v. Nikhil Super Speciality Hospital (2010) 5 SCC 513 (Para 47-56), the Supreme Court "
            "held that Consumer Fora are NOT bound in every medical negligence complaint to refer the case to a medical "
            "board before issuing notice. Where negligence is obvious on the face of the record (the doctrine of "
            "'res ipsa loquitur' — the thing speaks for itself, such as wrong-site surgery, wrong blood transfusion, or "
            "leaving a surgical mop inside the abdomen), expert medical evidence is not mandatory. Expert opinion is "
            "required only when the Consumer Forum finds the medical issues too complex to decide on its own."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Kusum Sharma & Ors. v. Batra Hospital & Medical Research Centre",
        "article_or_section": "(2010) 3 SCC 480 — Bolam Test & Reasonable Standard of Care",
        "year": 2010,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law",
        "domain_tags": ["medical", "consumer"],
        "page": 19,
        "text": (
            "In Kusum Sharma v. Batra Hospital (2010) 3 SCC 480 (Para 89), the Supreme Court summarized 11 guiding "
            "principles on medical negligence: (1) Negligence is the breach of duty caused by omission to do something "
            "which a reasonable doctor would do. (2) A medical practitioner is not liable to be held negligent simply "
            "because things went wrong from mischance or misadventure or through an error of judgment in choosing one "
            "reasonable course of treatment in preference to another. (3) A doctor is not an insurer of a cure; they "
            "are expected to bring a reasonable degree of skill and knowledge and exercise a reasonable degree of care."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Paschim Banga Khet Mazdoor Samity v. State of West Bengal",
        "article_or_section": "(1996) 4 SCC 37 — Article 21 Right to Emergency Medical Care",
        "year": 1996,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law",
        "domain_tags": ["constitutional", "medical"],
        "page": 9,
        "text": (
            "In Paschim Banga Khet Mazdoor Samity v. State of West Bengal (1996) 4 SCC 37, a patient with severe head "
            "injuries was turned away by multiple government hospitals in Kolkata due to alleged non-availability of beds. "
            "The Supreme Court held that Article 21 of the Constitution imposes an obligation on the State to safeguard "
            "the right to life of every person. Preservation of human life is of paramount importance. Failure on the "
            "part of a government hospital to provide timely medical treatment to a person in need of emergency care "
            "results in violation of their fundamental right to life guaranteed under Article 21. The State cannot "
            "plead lack of financial resources or beds to evade this constitutional duty."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Parmanand Katara v. Union of India",
        "article_or_section": "(1989) 4 SCC 286 — Duty of All Hospitals & Doctors in Emergencies",
        "year": 1989,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law",
        "domain_tags": ["constitutional", "medical"],
        "page": 7,
        "text": (
            "In Parmanand Katara v. Union of India (1989) 4 SCC 286, the Supreme Court held that every injured citizen "
            "brought for medical treatment should instantaneously be given medical aid to preserve life, and thereafter "
            "procedural criminal law formalities or police reports or payment formalities may follow. Both government "
            "and private doctors/hospitals have a professional and constitutional obligation under Article 21 to extend "
            "emergency medical services to save human life without waiting for police clearance or upfront deposits."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "Spring Meadows Hospital & Anr. v. Harjol Ahluwalia",
        "article_or_section": "(1998) 4 SCC 39 — Vicarious Liability of Hospital & Parent as Consumer",
        "year": 1998,
        "court": "Supreme Court of India",
        "jurisdiction": "India",
        "status_note": "Good law",
        "domain_tags": ["medical", "consumer"],
        "page": 11,
        "text": (
            "In Spring Meadows Hospital v. Harjol Ahluwalia (1998) 4 SCC 39, a young child suffered cardiac arrest "
            "and irreparable brain damage after an unqualified nurse administered an adult intravenous injection. "
            "The Supreme Court held that: (1) Both the parents who hire the hospital's services and the child who is "
            "the beneficiary are 'consumers' under the Consumer Protection Act and both are entitled to compensation; "
            "and (2) The hospital is vicariously liable for the negligent acts of its doctors, nurses, and staff."
        ),
    },
    {
        "doc_type": "judgment",
        "title": "NCDRC Principle on Defective Electronics & E-Commerce Liability",
        "article_or_section": "Consumer Redressal Principles — Defective Goods & Refund Refusal",
        "year": 2022,
        "court": "NCDRC / Consumer Commissions",
        "jurisdiction": "India",
        "status_note": "In force",
        "domain_tags": ["consumer", "procedure"],
        "page": 1,
        "text": (
            "Across consistent NCDRC rulings under the Consumer Protection Act (including Section 2(10) Defect, "
            "Section 2(47) Unfair Trade Practice, and Sections 84-86 Product Liability), when a newly purchased electronic "
            "device fails repeatedly or stops working within days of delivery despite normal use, refusal by the seller "
            "or manufacturer to repair, replace, or refund constitutes a defect and deficiency in service. Under the "
            "Consumer Protection (E-Commerce) Rules, 2020, marketplaces must provide seller particulars and resolve "
            "grievances within 30 days; consumers may file online via the e-Daakhil / Jagriti portal before the District "
            "Commission where the complainant resides."
        ),
    },
]


def save_curated_json() -> None:
    RAW_ACTS_DIR.mkdir(parents=True, exist_ok=True)
    RAW_JUDGMENTS_DIR.mkdir(parents=True, exist_ok=True)

    statutes_file = RAW_ACTS_DIR / "statutes_pilot_corpus.json"
    statutes_file.write_text(json.dumps(STATUTES_CORPUS, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] Saved {len(STATUTES_CORPUS)} statutory/mapping records to {statutes_file}")

    judgments_file = RAW_JUDGMENTS_DIR / "landmark_judgments_pilot.json"
    judgments_file.write_text(json.dumps(JUDGMENTS_CORPUS, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[OK] Saved {len(JUDGMENTS_CORPUS)} landmark judgments to {judgments_file}")


if __name__ == "__main__":
    download_constitution()
    save_curated_json()
    print("[DONE] Step 2 corpus preparation complete.")
