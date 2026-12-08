export interface Tone {
  id: string;
  label: string;
  description: string;
  recommendedVoices: string[];
  instruction: string;
}

export const TONES: Tone[] = [
  {
    id: 'neutral',
    label: 'Neutral',
    description: 'Clear, balanced delivery',
    recommendedVoices: ['en-GB-SoniaNeural', 'en-US-ChristopherNeural'],
    instruction: 'Deliver this in a neutral, professional tone without emphasis or emotion.',
  },
  {
    id: 'professional',
    label: 'Professional',
    description: 'Formal, authoritative tone',
    recommendedVoices: ['en-GB-RyanNeural', 'en-US-ChristopherNeural'],
    instruction: 'Deliver this in a professional, formal, authoritative tone. Sound confident and knowledgeable.',
  },
  {
    id: 'casual',
    label: 'Casual',
    description: 'Conversational, friendly',
    recommendedVoices: ['en-US-JennyNeural', 'en-GB-SoniaNeural'],
    instruction: 'Deliver this in a casual, conversational, friendly tone. Sound relaxed and approachable.',
  },
  {
    id: 'enthusiastic',
    label: 'Enthusiastic',
    description: 'Energetic, upbeat delivery',
    recommendedVoices: ['en-US-JennyNeural', 'en-NG-EzinneNeural'],
    instruction: 'Deliver this with enthusiasm and energy. Sound excited and positive about the content.',
  },
  {
    id: 'serious',
    label: 'Serious',
    description: 'Grave, somber tone',
    recommendedVoices: ['en-GB-RyanNeural', 'en-ZA-LukeNeural'],
    instruction: 'Deliver this in a serious, grave tone. Sound thoughtful and measured.',
  },
  {
    id: 'warm',
    label: 'Warm',
    description: 'Empathetic, caring tone',
    recommendedVoices: ['en-US-JennyNeural', 'en-AU-NatashaNeural'],
    instruction: 'Deliver this with warmth and empathy. Sound caring and genuine.',
  },
];

export function getToneById(id: string): Tone {
  return TONES.find(t => t.id === id) ?? TONES[0]!;
}
