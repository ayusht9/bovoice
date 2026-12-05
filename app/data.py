"""Synthetic clinic catalogue: departments, doctors, tests. Single source of truth for DB seed, KB and UI."""

# dept id, name, Hindi name, aliases (English + Hinglish words callers actually use), blurb
DEPARTMENTS = [
    ("general", "General Medicine", "सामान्य चिकित्सा", "fever bukhar cold khansi cough weakness general physician family doctor",
     "Fever, infections, BP, weakness and everyday health problems."),
    ("diabetes", "Diabetes & Thyroid", "मधुमेह और थायराइड", "sugar diabetes madhumeh thyroid insulin diabetologist endocrinologist",
     "Sugar control, insulin plans, thyroid and hormone care."),
    ("cardio", "Cardiology", "हृदय रोग", "heart dil chest seene bp blood pressure ecg cardiologist",
     "Heart checkups, BP, ECG and cardiac risk screening."),
    ("pediatrics", "Child Care", "बाल रोग", "child bachcha bachche baby kids pediatrician vaccination teeka",
     "Children up to 14 years, growth checks and vaccinations."),
    ("gyne", "Women's Health", "स्त्री रोग", "gynae gynecologist pregnancy delivery period mahila women",
     "Pregnancy care, periods, PCOD and women's wellness."),
    ("ortho", "Orthopaedics", "हड्डी रोग", "bone haddi joint ghutna knee back pain kamar fracture orthopedic",
     "Bones, joints, back pain, sports injuries and fractures."),
    ("ent", "ENT", "नाक, कान, गला", "ear kaan nose naak throat gala sinus tonsil ent",
     "Ear, nose and throat problems, hearing and sinus."),
    ("eye", "Eye Care", "नेत्र रोग", "eye aankh ankh vision chashma spectacles cataract ophthalmologist",
     "Eye checkups, spectacle power, cataract screening."),
    ("dental", "Dental", "दंत चिकित्सा", "teeth daant tooth dentist root canal cleaning braces",
     "Cleaning, fillings, root canal, braces and extractions."),
    ("derma", "Skin & Hair", "त्वचा रोग", "skin twacha hair baal acne pimple allergy rash dermatologist",
     "Acne, allergies, rashes, hair fall and skin infections."),
    ("physio", "Physiotherapy", "फिजियोथेरेपी", "physio physiotherapy exercise stroke rehab back neck",
     "Pain relief, post-surgery and stroke rehabilitation."),
    ("psych", "Mind & Wellness", "मानसिक स्वास्थ्य", "stress anxiety tension neend sleep depression counselling psychiatrist",
     "Stress, sleep, anxiety and counselling — confidential."),
    ("lab", "Pathology Lab", "पैथोलॉजी लैब", "blood test khoon ki jaanch urine sample lab report",
     "Blood and urine tests, home sample collection."),
    ("radiology", "X-ray & Scans", "एक्स-रे और स्कैन", "xray x-ray ultrasound sonography scan",
     "Digital X-ray and ultrasound with same-day reports."),
]

# id, name, dept, fee, weekdays (0=Mon), times, languages, experience years
DOCTORS = [
    ("D01", "Dr. Anjali Sharma", "general", 400, [0, 1, 2, 3, 4, 5], ["09:30", "10:30", "11:30", "17:30", "18:30", "19:30"], "Hindi, English", 14),
    ("D02", "Dr. Vikram Singh", "general", 350, [0, 1, 2, 3, 4, 5, 6], ["09:00", "10:00", "11:00", "12:00"], "Hindi, Punjabi, English", 9),
    ("D03", "Dr. Rajesh Iyer", "diabetes", 600, [0, 2, 4, 5], ["09:30", "10:00", "10:30", "11:00", "11:30"], "Tamil, Hindi, English", 18),
    ("D04", "Dr. Farah Khan", "diabetes", 550, [1, 3, 5], ["17:00", "17:30", "18:00", "18:30"], "Hindi, Urdu, English", 11),
    ("D05", "Dr. Suresh Menon", "cardio", 800, [0, 2, 4], ["10:00", "11:00", "12:00", "17:00"], "Malayalam, Tamil, English", 22),
    ("D06", "Dr. Meena Krishnan", "pediatrics", 500, [0, 1, 2, 3, 4], ["17:00", "17:30", "18:00", "18:30"], "Tamil, English, Hindi", 12),
    ("D07", "Dr. Arjun Patel", "pediatrics", 450, [1, 3, 5], ["09:30", "10:30", "11:30"], "Gujarati, Hindi, English", 7),
    ("D08", "Dr. Kavita Joshi", "gyne", 700, [0, 1, 3, 4], ["10:00", "11:00", "12:00", "17:30", "18:30"], "Hindi, Marathi, English", 16),
    ("D09", "Dr. Priyanka Das", "gyne", 650, [2, 5], ["10:00", "11:00", "17:00", "18:00"], "Bengali, Hindi, English", 8),
    ("D10", "Dr. Manoj Verma", "ortho", 700, [0, 2, 4, 5], ["10:00", "11:00", "12:00", "18:00", "19:00"], "Hindi, English", 15),
    ("D11", "Dr. Lakshmi Rao", "ent", 550, [1, 3, 5], ["10:00", "11:00", "17:00", "18:00"], "Telugu, Kannada, English", 13),
    ("D12", "Dr. Imran Qureshi", "eye", 500, [0, 1, 2, 3, 4], ["09:30", "10:30", "11:30", "12:30"], "Hindi, Urdu, English", 10),
    ("D13", "Dr. Neha Gupta", "dental", 300, [0, 1, 2, 3, 4, 5], ["10:00", "11:00", "12:00", "17:00", "18:00", "19:00"], "Hindi, English", 6),
    ("D14", "Dr. Karthik Subramaniam", "derma", 600, [0, 2, 4], ["17:00", "17:30", "18:00", "18:30", "19:00"], "Tamil, English", 9),
    ("D15", "Rohit Yadav (PT)", "physio", 400, [0, 1, 2, 3, 4, 5], ["08:00", "09:00", "16:00", "17:00", "18:00"], "Hindi, Bhojpuri, English", 8),
    ("D16", "Dr. Sneha Kulkarni", "psych", 900, [1, 3, 5], ["11:00", "12:00", "17:00", "18:00"], "Marathi, Hindi, English", 12),
]

# test name -> (price, dept, prep)
LAB_TESTS = {
    "fasting blood sugar": (80, "lab", "10-12 hours fasting, only water"),
    "hba1c": (450, "lab", "No fasting"),
    "lipid profile": (500, "lab", "12 hours fasting, no oily food the night before"),
    "thyroid profile": (550, "lab", "No fasting; give sample before thyroid tablet"),
    "cbc": (300, "lab", "No fasting"),
    "diabetes package": (899, "lab", "12 hours fasting"),
    "liver function test": (600, "lab", "8 hours fasting preferred"),
    "kidney function test": (550, "lab", "No fasting"),
    "vitamin d": (900, "lab", "No fasting"),
    "vitamin b12": (750, "lab", "No fasting"),
    "urine routine": (150, "lab", "First morning urine sample preferred"),
    "dengue test": (600, "lab", "No fasting"),
    "full body checkup": (1999, "lab", "12 hours fasting; 60+ parameters"),
    "ecg": (250, "cardio", "No preparation; avoid heavy exercise before"),
    "chest x-ray": (400, "radiology", "Remove metal items"),
    "ultrasound abdomen": (1100, "radiology", "6 hours fasting, drink water 1 hour before so bladder is full"),
}

PATIENTS = [  # synthetic existing patients
    ("Ramesh Gupta", "9876543210"), ("Sunita Devi", "9839012345"), ("Mohammed Asif", "9450123456"),
    ("Lakshmi Narayanan", "9840011223"), ("Pooja Mishra", "9118765432"), ("Arvind Kumar", "9935566778"),
    ("Geeta Yadav", "9721345678"), ("Selvi Murugan", "9444123987"), ("Harpreet Kaur", "9876001122"),
    ("Anil Tiwari", "9415098765"), ("Fatima Begum", "9026543210"), ("Sanjay Chauhan", "9670112233"),
    ("Divya Reddy", "9848022338"), ("Rahul Srivastava", "8299123456"), ("Kamla Bai", "7388001234"),
]


def kb_markdown() -> str:
    """Generate the doctors/departments KB doc from the catalogue so the agent and DB never disagree."""
    dname = {d[0]: d[1] for d in DEPARTMENTS}
    days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
    out = ["# Doctors and Departments\n"]
    for did, name, hindi, aliases, blurb in DEPARTMENTS:
        docs = [d for d in DOCTORS if d[2] == did]
        out.append(f"## {name} ({hindi})\n{blurb} Common words: {aliases}.")
        for _, dn, _, fee, wd, times, langs, exp in docs:
            out.append(f"{dn} — {name}, {exp} years experience. Fee Rs {fee}. Days: {', '.join(days[i] for i in wd)}. "
                       f"Timings {times[0]} to {times[-1]}. Speaks {langs}.")
        tests = [f"{t} Rs {p} ({prep})" for t, (p, dep, prep) in LAB_TESTS.items() if dep == did]
        if tests:
            out.append("Tests: " + "; ".join(tests) + ".")
        out.append("")
    return "\n".join(out)
