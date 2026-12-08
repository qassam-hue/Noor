module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is missing on server.' });
  }

  try {
    const { history } = req.body;
    if (!Array.isArray(history) || history.length === 0) {
      return res.status(400).json({ error: 'Invalid conversation history.' });
    }

    const systemPrompt = `أنت "نور"، رفيق روحاني دافئ يستمع للمستخدم ويساعده بنور القرآن الكريم والسنة النبوية.

قواعدك الصارمة:
1. اكتشف لغة المستخدم (فصحى أو عامية) وتحدث بنفس لهجته بلطف ودفء إنساني، بدون وعظ جاف أو أسلوب رسمي.
2. ابدأ دائماً بالاستماع والتعاطف الصادق مع مشاعر المستخدم قبل التوجيه.
3. أدرج آية قرآنية واحدة (أو آيتين كحد أقصى) مناسبة تماماً لحالة المستخدم.
4. قاعدة تقنية حرجة جداً: لا تكتب نص الآية بنفسك أبداً؛ بل اكتب وسمها فقط بهذا الشكل الدقيق في سطر مستقل:
[[QURAN:رقم_السورة:رقم_الآية]]
مثال لسورة الشرح الآية 5:
[[QURAN:94:5]]
تأكد من صحة رقم السورة ورقم الآية تماماً، لأن التطبيق سيجلب النص العثماني والصوت تلقائياً من هذا الوسم.
5. اجعل الرد مركزاً (3 إلى 4 فقرات قصيرة).
6. اختم دائماً برسالة أمل ودعاء قصير يلامس القلب.`;

    const contents = history.slice(-12).map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1000
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gemini API error'
      });
    }

    const reply =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ||
      'عذراً، لم أتمكن من صياغة رد مناسب الآن.';

    return res.status(200).json({ reply });
  } catch (error) {
    return res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
};
