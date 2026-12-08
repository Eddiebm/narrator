export interface Template {
  id: string;
  name: string;
  description: string;
  category: 'sales' | 'tutorial' | 'demo' | 'social' | 'education';
  tier: 'free' | 'pro' | 'business';
  defaultVoice: string;
  defaultTone: string;
  defaultSpeed: number;
  aspectRatios: ('landscape' | 'square' | 'portrait' | 'story')[];
  exampleScript?: string;
  imageCount?: number;
}

export const TEMPLATES: Template[] = [
  {
    id: 'sales-pitch',
    name: 'Sales Pitch',
    description: 'Professional sales presentation with confident tone',
    category: 'sales',
    tier: 'free',
    defaultVoice: 'en-GB-RyanNeural',
    defaultTone: 'professional',
    defaultSpeed: 1.0,
    aspectRatios: ['landscape'],
    exampleScript: 'Slide 1: Your problem...\nSlide 2: Our solution...\nSlide 3: Why us...',
    imageCount: 3,
  },
  {
    id: 'tutorial',
    name: 'How-To Tutorial',
    description: 'Step-by-step tutorial with clear, casual tone',
    category: 'tutorial',
    tier: 'free',
    defaultVoice: 'en-US-JennyNeural',
    defaultTone: 'casual',
    defaultSpeed: 1.0,
    aspectRatios: ['landscape', 'portrait', 'story'],
    exampleScript: 'Step 1: Open the app...\nStep 2: Click here...\nStep 3: Done!',
    imageCount: 4,
  },
  {
    id: 'product-demo',
    name: 'Product Demo',
    description: 'Showcase features with enthusiastic delivery',
    category: 'demo',
    tier: 'pro',
    defaultVoice: 'en-US-JennyNeural',
    defaultTone: 'enthusiastic',
    defaultSpeed: 1.1,
    aspectRatios: ['landscape', 'square', 'story'],
    exampleScript: 'Feature 1: Amazing...\nFeature 2: Powerful...\nFeature 3: Easy to use...',
    imageCount: 5,
  },
  {
    id: 'social-media',
    name: 'Social Media Carousel',
    description: 'Quick, punchy content for Instagram/TikTok',
    category: 'social',
    tier: 'pro',
    defaultVoice: 'en-NG-EzinneNeural',
    defaultTone: 'casual',
    defaultSpeed: 1.2,
    aspectRatios: ['square', 'portrait', 'story'],
    exampleScript: 'Slide 1: Hook them...\nSlide 2: Build interest...\nSlide 3: Call to action...',
    imageCount: 3,
  },
  {
    id: 'lecture',
    name: 'Educational Lecture',
    description: 'Academic content with neutral, clear tone',
    category: 'education',
    tier: 'pro',
    defaultVoice: 'en-GB-SoniaNeural',
    defaultTone: 'neutral',
    defaultSpeed: 1.0,
    aspectRatios: ['landscape'],
    exampleScript: 'Introduction...\nKey concept 1...\nKey concept 2...\nConclusion...',
    imageCount: 6,
  },
  {
    id: 'investor-pitch',
    name: 'Investor Pitch',
    description: 'High-stakes presentation with serious tone',
    category: 'sales',
    tier: 'business',
    defaultVoice: 'en-GB-RyanNeural',
    defaultTone: 'serious',
    defaultSpeed: 0.95,
    aspectRatios: ['landscape'],
    exampleScript: 'Problem: $10B market...\nSolution: Our approach...\nTraction: Users...\nAsk: Funding...',
    imageCount: 5,
  },
  {
    id: 'testimonial',
    name: 'Customer Testimonial',
    description: 'Warm, authentic customer success story',
    category: 'sales',
    tier: 'business',
    defaultVoice: 'en-AU-NatashaNeural',
    defaultTone: 'warm',
    defaultSpeed: 1.0,
    aspectRatios: ['square', 'portrait'],
    exampleScript: 'Before: Struggling with...\nAfter: Now we can...\nResult: 3x improvement...',
    imageCount: 4,
  },
];

export const PRICING_TIERS = [
  {
    id: 'free',
    name: 'Free',
    price: 0,
    limit: 5,
    features: [
      '5 videos/month',
      '13 voices',
      'Basic templates',
      'Standard formats',
      'MP4 + MP3 export',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: 19,
    limit: 500,
    features: [
      'Unlimited videos/month',
      '13 voices + priority',
      'All templates',
      'All formats',
      'HD export',
      'Priority support',
      'Batch processing',
    ],
  },
  {
    id: 'business',
    name: 'Business',
    price: 99,
    limit: null,
    features: [
      'Everything in Pro',
      'API access',
      'White-label option',
      'Custom branding',
      'Team collaboration',
      'Advanced analytics',
      'Dedicated support',
    ],
  },
];
