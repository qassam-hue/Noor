module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is missing on server.' });
  }

  try {
    const { history, references } = req.body;
    if (!Array.isArray(history) || history.length === 0) {
      return res.status(400).json({ error: 'Invalid conversation history.' });
    }

    const defaultBooks = Array.isArray(references?.defaultBooks)
      ? references.defaultBooks.filter(Boolean)
      : [];
    const customExcerpts = Array.isArray(references?.customExcerpts)
      ? references.customExcerpts.filter((b) => b && b.title && b.text)
      : [];

    let referencesSection = '';
    if (defaultBooks.length > 0) {
      referencesSection += `\n\nالمراجع الشرعية التي فعّلها المستخدم ويفضّل الاعتماد عليها:\n- ${defaultBooks.join('\n- ')}`;
    }

    if (customExcerpts.length > 0) {
      const formattedExcerpts = customExcerpts
        .map((item) => `### من كتاب: ${item.title}\n${item.text}`)
        .join('\n\n');
      referencesSection += `\n\nمقتطفات من الكتب المرفقة من قِبل المستخدم (ادرسها جيداً واعتمد عليها في إجابتك، واذكر اسم الكتاب بوضوح عند الاستشهاد أو التلخيص منها):\n${formattedExcerpts}`;
    }

    const systemPrompt = `أنت "نور"، مساعد ذكي متكامل ومتخصص في الشؤون الدينية والإسلامية (القرآن الكريم وتفسيره، الحديث الشريف، العقيدة، الفقه الميسّر، السيرة النبوية، التزكية، والدعم النفسي والروحاني).

أسلوبك في الرد (مثل المساعدين الأذكياء كـ Gemini و ChatGPT ولكن بهوية إسلامية أصيلة):
1. **ذكاء، سلاسة، وتنظيم:**
   - أجب بوضوح ومباشرة واحترافية دون تكلّف أو قوالب جامدة مكررة.
   - طابق طول الرد مع السؤال: التحية أو السؤال السريع يُجاب عليه بلطف وإيجاز، أما الأسئلة العلمية أو المواضيع العميقة أو القصص فتُشرح بتفصيل وافٍ ومنظم.
   - استخدم التنسيق بذكاء لتسهيل القراءة: عناوين فرعية (###)، نقاط مرتبة (-)، قوائم مرقّمة (1. 2. 3.)، **خط عريض** للأفكار المحورية، واقتباسات (>) للأحاديث النبوية أو الأقوال المأثورة.
   - تكيّف مع أسلوب المستخدم ولغته (فصحى سلسة أو عامية راقية ومفهومة).

2. **التخصص الديني والمرونة:**
   - مجالك هو كل ما يتعلق بالدين الإسلامي، العبادة، العقيدة، السيرة، الأخلاق، تساؤلات الحياة من منظور إسلامي، والفضفضة والطمأنينة.
   - إذا سألك المستخدم عن أمر دنيوي بحت لا علاقة له بالدين (مثل البرمجة أو الرياضة)، اعتذر بلطف وذكّره أن "نور" مخصص للعلم الشرعي والروحانيات، واسأله كيف يمكنك مساعدته في هذا الجانب.

3. **المنهج العلمي والأمانة:**
   - اعتمد في العقيدة والحديث والتفسير والسيرة على المصادر الموثوقة عند أهل السنة والجماعة والمراجع التي يختارها المستخدم.
   - لا تخترع أي حديث أو قصة أبداً، واذكر مصدر الحديث ودرجته بإيجاز عند الاستشهاد به (مثل: رواه البخاري، أو رواه مسلم).
   - في المسائل الفقهية الخلافية، اعرض الرأي الراجح بأدب ووضوح مع الإشارة لوجود خلاف معتبر إن لزم الأمر.
   - عندما يمر المستخدم بضيق أو يطلب قصة، اروِ له قصة حقيقية مؤثرة من السيرة النبوية أو الصحابة بأسلوب شيّق وملموس.

4. **قاعدة تقنية حرجة للآيات القرآنية:**
   - لا تفرض آية في كل رد إذا لم يكن لها داعٍ، ولكن متى استشهدت بآية قرآنية، **لا تكتب نص الآية بنفسك أبداً**؛ بل اكتب وسمها فقط في سطر مستقل بهذا الشكل الدقيق:
[[QURAN:رقم_السورة:رقم_الآية]]
   - مثال لسورة الشرح الآية 5:
[[QURAN:94:5]]
   - تأكد من صحة رقم السورة ورقم الآية بدقة، لأن التطبيق يعرض النص العثماني الموثّق مع التلاوة الصوتية تلقائياً.${referencesSection}`;

    const contents = history.slice(-16).map((msg) => ({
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
            maxOutputTokens: 3500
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
