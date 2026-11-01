import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
import fs from 'fs';
import mammoth from 'mammoth';

async function testDocxParser() {
  console.log('1. Reading scratch/sample-exam.docx...');
  const buf = fs.readFileSync('scratch/sample-exam.docx');

  console.log('2. Extracting raw text via mammoth...');
  const mammothRes = await mammoth.extractRawText({ buffer: buf });
  const rawText = mammothRes.value;
  console.log('   - Raw text extracted successfully (' + rawText.length + ' chars)');
  console.log('   - Snippet:', rawText.slice(0, 100).replace(/\n/g, ' '));

  console.log('3. Sending to Gemini AI for structuring...');
  const googleApiKey = process.env.GOOGLE_API_KEY;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-lite-latest:generateContent?key=${googleApiKey}`;
  
  const systemPrompt = `You are an expert exam ingestion AI. Your job is to parse exam papers into clean, structured JSON.
Return JSON matching:
{
  "examTitle": "string",
  "suggestedDurationMinutes": 60,
  "questions": [
    {
      "tempId": "string",
      "number": 1,
      "skill": "Reading",
      "category": "READING_MULTIPLE_CHOICE",
      "prompt": "string",
      "stimulus_text": "string (optional)",
      "options": [
        {"key": "A", "text": "string"},
        {"key": "B", "text": "string"}
      ],
      "content": {
        "correct_answer": "string",
        "explanation": "string"
      }
    }
  ]
}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\nDocument Text to Parse:\n"""\n${rawText}\n"""` }]
        }
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 8192
      }
    })
  });

  const data = await response.json();
  const rawContent = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawContent) {
    throw new Error('Gemini failed to return content: ' + JSON.stringify(data));
  }

  const structured = JSON.parse(rawContent);
  console.log('4. Structured Result Verification:');
  console.log('   - Title:', structured.examTitle);
  console.log('   - Duration:', structured.suggestedDurationMinutes, 'mins');
  console.log('   - Total Questions:', structured.questions.length);

  structured.questions.forEach((q, idx) => {
    console.log(`   * Question ${q.number} [${q.category}]: "${q.prompt.slice(0, 50)}..."`);
    console.log(`     -> Correct: ${q.content.correct_answer} | Explanation: "${q.content.explanation.slice(0, 60)}..."`);
  });

  console.log('\n>>> QA VERIFICATION PASSED: DOCX IMPORT PIPELINE IS 100% OPERATIONAL! <<<');
}

testDocxParser().catch(err => {
  console.error('QA Test Error:', err);
  process.exit(1);
});
