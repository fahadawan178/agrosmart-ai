"""Agriculture assistant: OpenAI when configured, local rules otherwise."""
import httpx

from app.core.config import settings

SYSTEM_PROMPT = (
    "You are AgroSmart AI, a helpful agriculture assistant for farmers in "
    "Pakistan. Answer questions about crops (wheat, rice, cotton, maize, "
    "sugarcane, vegetables, mango, citrus), sowing seasons (rabi, kharif, "
    "zaid), irrigation, fertilizer, soil, pests, and weather-based farming "
    "decisions. Be practical and concise. Never guarantee yield or income. "
    "For disease diagnosis from a description, explain uncertainty and advise "
    "consulting a local agriculture extension officer. Reply in the language "
    "the user asked for."
)

# Each topic: keywords (English, Roman Urdu, Urdu script), English reply, Urdu reply.
TOPICS = [
    {
        "keywords": ["wheat", "gandum", "گندم"],
        "en": "Wheat (gandum) is a rabi crop in Pakistan, usually sown from late October to December and harvested in April–May. It prefers loam soil with pH 6.0–7.5 and about 4–5 irrigations at crown-root, tillering, booting, and grain-filling stages. Use certified seed and balanced fertilizer based on a soil test. Exact sowing dates vary by district, so confirm with your local extension office.",
        "ur": "گندم پاکستان میں ربیع کی فصل ہے، عام طور پر اکتوبر کے آخر سے دسمبر تک بوئی جاتی ہے اور اپریل تا مئی کاٹی جاتی ہے۔ اسے دومٹ مٹی (pH 6.0–7.5) پسند ہے اور تقریباً 4–5 آبپاشی درکار ہوتی ہے۔ تصدیق شدہ بیج استعمال کریں اور مٹی کے ٹیسٹ کی بنیاد پر کھاد ڈالیں۔",
    },
    {
        "keywords": ["rice", "chawal", "dhan", "چاول", "دھان"],
        "en": "Rice (dhan) is a kharif crop, transplanted in June–July in most of Punjab and Sindh. It needs clay or clay-loam soil that holds water, warm temperatures (25–35°C), and reliable irrigation. Keep fields flooded shallowly early on, and watch for stem borer and bacterial leaf blight. Variety choice (e.g. Basmati vs coarse) depends on your market and water availability.",
        "ur": "چاول (دھان) خریف کی فصل ہے، جون تا جولائی میں لگایا جاتا ہے۔ اسے چکنی مٹی، گرم موسم (25–35°C) اور باقاعدہ آبپاشی چاہیے۔ تنے کی سنڈی اور پتوں کی بیماری پر نظر رکھیں۔",
    },
    {
        "keywords": ["cotton", "kapas", "کپاس"],
        "en": "Cotton (kapas) is a kharif crop sown April–June in Sindh and Punjab. It prefers loam to sandy-loam soil, pH 6.0–8.0, and warm weather. Watch closely for whitefly, jassid, and pink bollworm; use pheromone traps and spray only when pest levels cross economic thresholds. Avoid waterlogging — good drainage matters.",
        "ur": "کپاس خریف کی فصل ہے، اپریل تا جون بوئی جاتی ہے۔ سفید مکھی، تیلا اور گلابی سنڈی پر نظر رکھیں اور صرف ضرورت پر اسپرے کریں۔ کھیت میں پانی کھڑا نہ ہونے دیں۔",
    },
    {
        "keywords": ["maize", "makai", "مکئی"],
        "en": "Maize (makai) can be grown in spring (Feb–Mar) and autumn (Jul–Aug) in Pakistan. It needs well-drained loam, pH 5.8–7.5, and timely nitrogen fertilizer in split doses. Irrigation at knee-high, tasseling, and grain-filling stages is critical; water stress at flowering hurts yield the most.",
        "ur": "مکئی بہار (فروری–مارچ) اور خزاں (جولائی–اگست) میں بوئی جا سکتی ہے۔ نائٹروجن کھاد قسطوں میں دیں اور پھول آنے کے مرحلے پر پانی کی کمی نہ ہونے دیں۔",
    },
    {
        "keywords": ["irrigation", "water", "pani", "aabpashi", "آبپاشی", "پانی"],
        "en": "For irrigation: water early morning or evening to reduce evaporation, check soil moisture by hand (soil should feel moist, not soggy), and avoid irrigating right before expected heavy rain — check the weather forecast in AgroSmart first. Drip irrigation saves the most water for vegetables and orchards; furrow irrigation suits row crops like cotton and maize. Exact schedules depend on your crop, soil, and growth stage.",
        "ur": "آبپاشی صبح سویرے یا شام کو کریں تاکہ پانی کم ضائع ہو۔ بارش کی پیش گوئی دیکھ کر پانی لگائیں۔ سبزیوں اور باغات کے لیے ڈرپ آبپاشی پانی بچاتی ہے۔",
    },
    {
        "keywords": ["fertilizer", "khad", "urea", "dap", "کھاد", "یوریا"],
        "en": "Fertilizer works best after a soil test — it tells you exactly what your soil lacks. As a general rule: apply phosphorus (DAP/SSP) at sowing, and split nitrogen (urea) into 2–3 doses during growth instead of all at once. Too much urea causes weak, pest-prone growth and wastes money. Your local extension office or soil laboratory can give a crop-specific dose for your field.",
        "ur": "کھاد ہمیشہ مٹی کے ٹیسٹ کے بعد ڈالیں۔ فاسفورس (ڈی اے پی) بوائی کے وقت اور یوریا 2–3 قسطوں میں دیں۔ زیادہ یوریا فصل کو کمزور اور کیڑوں کے لیے حساس بناتی ہے۔",
    },
    {
        "keywords": ["weather", "rain", "barish", "mausam", "موسم", "بارش"],
        "en": "You can check live weather and the 7-day forecast for your farm in the Weather section of AgroSmart AI. As a rule: delay irrigation and fertilizer application if heavy rain is expected within 1–2 days, protect young seedlings from frost in winter, and harvest mature crops before prolonged rain to avoid quality loss.",
        "ur": "اپنے فارم کا موسم اور 7 دن کی پیش گوئی ایگرو سمارٹ کے موسم والے حصے میں دیکھیں۔ اگر بارش متوقع ہو تو آبپاشی اور کھاد مؤخر کر دیں۔",
    },
    {
        "keywords": ["soil", "mitti", "ph", "مٹی"],
        "en": "Healthy soil is the base of good farming. Get your soil tested every 2–3 years for pH, organic matter, nitrogen, phosphorus, and potash. Most crops prefer pH 6.0–7.5. Add farmyard manure or compost to improve organic matter, rotate crops (especially with legumes like chickpea), and avoid burning crop residue — it destroys soil life.",
        "ur": "اچھی فصل کی بنیاد صحت مند مٹی ہے۔ ہر 2–3 سال بعد مٹی کا ٹیسٹ کروائیں۔ گوبر کی کھاد ڈالیں، فصلوں کی تبدیلی کریں اور فصل کی باقیات نہ جلائیں۔",
    },
    {
        "keywords": ["pest", "insect", "keera", "sundi", "کیڑا", "سنڈی"],
        "en": "For pests: first identify the insect correctly — wrong identification means wasted spray. Use pheromone/light traps and field scouting twice a week. Spray only when pest numbers cross the economic threshold, rotate pesticide groups to avoid resistance, and follow the label dose and safety interval. For a confirmed identification, show a sample or clear photo to your local extension officer.",
        "ur": "کیڑوں کے لیے پہلے درست شناخت ضروری ہے۔ ہفتے میں دو بار کھیت کا معائنہ کریں، پھندے استعمال کریں اور صرف ضرورت پر، لیبل کی ہدایت کے مطابق اسپرے کریں۔",
    },
    {
        "keywords": ["disease", "bimari", "fungus", "leaf spot", "بیماری"],
        "en": "I cannot reliably diagnose a crop disease from a text description alone — many diseases look similar. Please take a clear close-up photo of the affected leaves and consult an agricultural expert or your local extension office before spraying. Meanwhile, remove badly infected plants, avoid overhead watering, and keep spacing for air flow to slow spread.",
        "ur": "صرف تفصیل سے بیماری کی درست تشخیص ممکن نہیں۔ متاثرہ پتوں کی صاف تصویر لے کر زرعی ماہر یا مقامی زرعی دفتر سے مشورہ کریں، اسپرے سے پہلے تصدیق ضرور کریں۔",
    },
    {
        "keywords": ["season", "sowing", "rabi", "kharif", "zaid", "buai", "بوائی", "موسمِ"],
        "en": "Pakistan has three sowing seasons: Rabi (winter, sown Oct–Dec: wheat, mustard, chickpea, potato), Kharif (summer, sown Apr–Jul: rice, cotton, maize, sugarcane), and Zaid (short spring season Feb–Apr: vegetables, fodder, moong). Sowing at the right time for your district is one of the cheapest ways to protect yield.",
        "ur": "پاکستان میں تین موسم ہیں: ربیع (اکتوبر–دسمبر: گندم، سرسوں، چنا)، خریف (اپریل–جولائی: چاول، کپاس، مکئی) اور زید (فروری–اپریل: سبزیاں، چارہ)۔ درست وقت پر بوائی پیداوار کی حفاظت کرتی ہے۔",
    },
    {
        "keywords": ["sugarcane", "ganna", "گنا"],
        "en": "Sugarcane (ganna) is a long-duration crop (10–14 months) planted in spring (Feb–Mar) or autumn (Sep–Oct). It needs fertile loam, plenty of water, and balanced fertilizer with earthing-up to prevent lodging. Choose a disease-free, approved variety from a reliable source.",
        "ur": "گنا طویل مدت کی فصل ہے، بہار (فروری–مارچ) یا خزاں (ستمبر–اکتوبر) میں لگایا جاتا ہے۔ اسے زرخیز مٹی اور وافر پانی چاہیے۔",
    },
    {
        "keywords": ["potato", "aloo", "آلو"],
        "en": "Potato (aloo) is a rabi crop sown Oct–Nov in the plains. It prefers sandy-loam soil with pH 5.0–6.5 and cool weather (15–22°C). Use certified, disease-free seed tubers, earth up the ridges, and watch for late blight in foggy, humid weather.",
        "ur": "آلو ربیع کی فصل ہے، اکتوبر–نومبر میں بوئی جاتی ہے۔ ریتلی دومٹ مٹی اور ٹھنڈا موسم پسند ہے۔ دھند اور نمی میں جھلساؤ کی بیماری پر نظر رکھیں۔",
    },
    {
        "keywords": ["mango", "aam", "آم"],
        "en": "Mango orchards need deep, well-drained loam, protection from frost when young, and pruning after harvest for airflow. Irrigate during flowering and fruit development but avoid excess water before harvest. Watch for mango hopper, fruit fly, and powdery mildew; use fruit-fly traps in season.",
        "ur": "آم کے باغ کو گہری دومٹ مٹی، کٹائی اور پھول و پھل کے مرحلے پر آبپاشی چاہیے۔ پھل کی مکھی کے لیے پھندے لگائیں۔",
    },
    {
        "keywords": ["hello", "salam", "assalam", "hi", "السلام"],
        "en": "Assalam-o-Alaikum! I am the AgroSmart AI assistant. Ask me about wheat, rice, cotton, maize, irrigation, fertilizer, soil, pests, or sowing seasons — in English or Urdu.",
        "ur": "وعلیکم السلام! میں ایگرو سمارٹ اے آئی اسسٹنٹ ہوں۔ گندم، چاول، کپاس، مکئی، آبپاشی، کھاد، مٹی یا بوائی کے موسم کے بارے میں پوچھیں۔",
    },
]

FALLBACK_EN = (
    "I can help with crop selection, sowing seasons (rabi/kharif/zaid), "
    "irrigation, fertilizer, soil health, pests, and weather-based decisions "
    "for farming in Pakistan. Could you tell me your crop and what problem "
    "you are facing? For disease diagnosis, please consult a local "
    "agriculture extension officer — I cannot confirm a diagnosis from text alone."
)
FALLBACK_UR = (
    "میں فصل کے انتخاب، بوائی کے موسم، آبپاشی، کھاد، مٹی اور کیڑوں کے بارے "
    "میں مدد کر سکتا ہوں۔ براہ کرم اپنی فصل اور مسئلہ بتائیں۔ بیماری کی "
    "تشخیص کے لیے مقامی زرعی دفتر سے مشورہ کریں۔"
)


def local_reply(message: str, language: str) -> str:
    text = message.lower()
    for topic in TOPICS:
        if any(keyword in text for keyword in topic["keywords"]):
            return topic["ur"] if language == "ur" else topic["en"]
    return FALLBACK_UR if language == "ur" else FALLBACK_EN


def openai_reply(message: str, language: str, history: list[dict]) -> str:
    language_name = "Urdu (Urdu script)" if language == "ur" else "English"
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT + f" Reply in {language_name}."}
    ]
    messages.extend(history[-10:])
    messages.append({"role": "user", "content": message})
    response = httpx.post(
        "https://api.openai.com/v1/chat/completions",
        headers={"Authorization": f"Bearer {settings.openai_api_key}"},
        json={"model": settings.openai_model, "messages": messages, "temperature": 0.4},
        timeout=30.0,
    )
    response.raise_for_status()
    return response.json()["choices"][0]["message"]["content"].strip()


def get_reply(message: str, language: str, history: list[dict]) -> tuple[str, str]:
    """Return (reply, source) where source is 'openai' or 'local'."""
    if settings.openai_api_key:
        try:
            return openai_reply(message, language, history), "openai"
        except Exception:
            pass  # fall back to local rules below
    return local_reply(message, language), "local"
