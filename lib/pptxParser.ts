import JSZip from 'jszip';

export interface ParsedSlide {
  images: string[]; // base64 data URLs
  text: string; // extracted text
}

export async function parsePptx(file: File): Promise<ParsedSlide[]> {
  const zip = new JSZip();
  const loaded = await zip.loadAsync(file);
  const slides: ParsedSlide[] = [];

  // Get slide files
  const slideFiles = Object.keys(loaded.files)
    .filter(name => name.match(/^ppt\/slides\/slide\d+\.xml$/))
    .sort((a, b) => {
      const numA = parseInt(a.match(/\d+/)![0]);
      const numB = parseInt(b.match(/\d+/)![0]);
      return numA - numB;
    });

  for (const slidePath of slideFiles) {
    const slideXml = await loaded.file(slidePath)!.async('string');
    const text = extractTextFromSlide(slideXml);
    const images = await extractImagesFromSlide(loaded, slideXml, slidePath);
    slides.push({ images, text });
  }

  return slides;
}

function extractTextFromSlide(slideXml: string): string {
  // Extract all text from <a:t> elements
  const textMatches = slideXml.match(/<a:t>([^<]*)<\/a:t>/g) || [];
  return textMatches
    .map(match => match.replace(/<\/?a:t>/g, '').trim())
    .filter(Boolean)
    .join('\n');
}

async function extractImagesFromSlide(
  zip: JSZip,
  slideXml: string,
  slidePath: string
): Promise<string[]> {
  const images: string[] = [];

  // Extract image relationships from slide
  const relsPath = slidePath.replace(/slide(\d+)\.xml$/, 'slides/_rels/slide$1.xml.rels');
  let relsXml = '';
  try {
    relsXml = await zip.file(relsPath)?.async('string') || '';
  } catch {
    /* no rels file */
  }

  if (!relsXml) return images;

  // Find image relationships
  const imageRelMatches = relsXml.match(
    /<Relationship[^>]*Id="([^"]*)"[^>]*Type="[^"]*image[^"]*"[^>]*Target="([^"]*)"/g
  ) || [];

  const relMap = new Map<string, string>();
  imageRelMatches.forEach(match => {
    const id = match.match(/Id="([^"]*)"/)?.[1];
    const target = match.match(/Target="([^"]*)"/)?.[1];
    if (id && target) relMap.set(id, target);
  });

  // Find image references in slide
  const imageRefMatches = slideXml.match(/<a:blip[^>]*r:embed="([^"]*)"/g) || [];

  for (const match of imageRefMatches) {
    const embedId = match.match(/r:embed="([^"]*)"/)?.[1];
    if (!embedId) continue;

    const imagePath = relMap.get(embedId);
    if (!imagePath) continue;

    const fullPath = slidePath
      .replace(/[^/]*$/, '') // remove slide filename
      .replace(/\/$/, '') + '/' + imagePath;

    try {
      const imageData = await zip.file(fullPath)?.async('arraybuffer');
      if (imageData) {
        const blob = new Blob([imageData], { type: 'image/png' });
        const dataUrl = await blobToDataUrl(blob);
        images.push(dataUrl);
      }
    } catch {
      /* skip broken images */
    }
  }

  return images;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
