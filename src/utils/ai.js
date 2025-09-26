const franc = require('franc');
const logger = require('./logger');

/**
 * Language detection utility using franc
 * @param {string} text - Text to analyze
 * @returns {string} - Detected language code (ISO 639-1)
 */
function detectLanguage(text) {
  try {
    if (!text || text.trim().length < 3) {
      return 'en'; // Default to English for very short texts
    }

    // Use franc to detect language
    const detected = franc(text);
    
    // Map franc codes to common language codes
    const languageMap = {
      'eng': 'en',
      'spa': 'es',
      'fra': 'fr',
      'deu': 'de',
      'ita': 'it',
      'por': 'pt',
      'rus': 'ru',
      'jpn': 'ja',
      'kor': 'ko',
      'cmn': 'zh',
      'ara': 'ar',
      'hin': 'hi',
      'tur': 'tr',
      'nld': 'nl',
      'pol': 'pl',
      'swe': 'sv',
      'dan': 'da',
      'nor': 'no',
      'fin': 'fi',
      'ces': 'cs',
      'hun': 'hu',
      'ron': 'ro',
      'bul': 'bg',
      'hrv': 'hr',
      'slk': 'sk',
      'slv': 'sl',
      'est': 'et',
      'lav': 'lv',
      'lit': 'lt',
      'ell': 'el',
      'heb': 'he',
      'tha': 'th',
      'vie': 'vi',
      'ind': 'id',
      'msa': 'ms',
      'tgl': 'tl',
      'ukr': 'uk',
      'bel': 'be',
      'cat': 'ca',
      'eus': 'eu',
      'glg': 'gl',
      'und': 'en' // Undetermined -> English
    };

    const mappedLanguage = languageMap[detected] || 'en';
    
    logger.debug('Language detected', {
      text: text.substring(0, 100),
      detected,
      mapped: mappedLanguage
    });

    return mappedLanguage;
  } catch (error) {
    logger.warn('Language detection failed', {
      error: error.message,
      textLength: text?.length
    });
    return 'en'; // Default to English on error
  }
}

/**
 * Get supported languages for translation
 * @returns {Array} - Array of supported language objects
 */
function getSupportedLanguages() {
  return [
    { code: 'en', name: 'English', native: 'English' },
    { code: 'es', name: 'Spanish', native: 'Español' },
    { code: 'fr', name: 'French', native: 'Français' },
    { code: 'de', name: 'German', native: 'Deutsch' },
    { code: 'it', name: 'Italian', native: 'Italiano' },
    { code: 'pt', name: 'Portuguese', native: 'Português' },
    { code: 'ru', name: 'Russian', native: 'Русский' },
    { code: 'ja', name: 'Japanese', native: '日本語' },
    { code: 'ko', name: 'Korean', native: '한국어' },
    { code: 'zh', name: 'Chinese', native: '中文' },
    { code: 'ar', name: 'Arabic', native: 'العربية' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'tr', name: 'Turkish', native: 'Türkçe' },
    { code: 'nl', name: 'Dutch', native: 'Nederlands' },
    { code: 'pl', name: 'Polish', native: 'Polski' },
    { code: 'sv', name: 'Swedish', native: 'Svenska' },
    { code: 'da', name: 'Danish', native: 'Dansk' },
    { code: 'no', name: 'Norwegian', native: 'Norsk' },
    { code: 'fi', name: 'Finnish', native: 'Suomi' },
    { code: 'cs', name: 'Czech', native: 'Čeština' },
    { code: 'hu', name: 'Hungarian', native: 'Magyar' },
    { code: 'ro', name: 'Romanian', native: 'Română' },
    { code: 'bg', name: 'Bulgarian', native: 'Български' },
    { code: 'hr', name: 'Croatian', native: 'Hrvatski' },
    { code: 'sk', name: 'Slovak', native: 'Slovenčina' },
    { code: 'sl', name: 'Slovenian', native: 'Slovenščina' },
    { code: 'et', name: 'Estonian', native: 'Eesti' },
    { code: 'lv', name: 'Latvian', native: 'Latviešu' },
    { code: 'lt', name: 'Lithuanian', native: 'Lietuvių' },
    { code: 'el', name: 'Greek', native: 'Ελληνικά' },
    { code: 'he', name: 'Hebrew', native: 'עברית' },
    { code: 'th', name: 'Thai', native: 'ไทย' },
    { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
    { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
    { code: 'ms', name: 'Malay', native: 'Bahasa Melayu' },
    { code: 'tl', name: 'Filipino', native: 'Filipino' },
    { code: 'uk', name: 'Ukrainian', native: 'Українська' },
    { code: 'be', name: 'Belarusian', native: 'Беларуская' },
    { code: 'ca', name: 'Catalan', native: 'Català' },
    { code: 'eu', name: 'Basque', native: 'Euskera' },
    { code: 'gl', name: 'Galician', native: 'Galego' }
  ];
}

/**
 * Validate language code
 * @param {string} languageCode - Language code to validate
 * @returns {boolean} - Whether the language code is supported
 */
function isValidLanguageCode(languageCode) {
  const supportedLanguages = getSupportedLanguages();
  return supportedLanguages.some(lang => lang.code === languageCode);
}

/**
 * Get language name from code
 * @param {string} languageCode - Language code
 * @returns {string} - Language name or the code if not found
 */
function getLanguageName(languageCode) {
  const supportedLanguages = getSupportedLanguages();
  const language = supportedLanguages.find(lang => lang.code === languageCode);
  return language ? language.name : languageCode;
}

/**
 * Get native language name from code
 * @param {string} languageCode - Language code
 * @returns {string} - Native language name or the code if not found
 */
function getNativeLanguageName(languageCode) {
  const supportedLanguages = getSupportedLanguages();
  const language = supportedLanguages.find(lang => lang.code === languageCode);
  return language ? language.native : languageCode;
}

/**
 * Clean and prepare text for AI processing
 * @param {string} text - Text to clean
 * @param {Object} options - Cleaning options
 * @returns {string} - Cleaned text
 */
function cleanTextForAI(text, options = {}) {
  if (!text || typeof text !== 'string') {
    return '';
  }

  const {
    removeExtraWhitespace = true,
    removeSpecialChars = false,
    maxLength = null,
    preserveLineBreaks = true
  } = options;

  let cleaned = text;

  // Remove extra whitespace
  if (removeExtraWhitespace) {
    if (preserveLineBreaks) {
      cleaned = cleaned.replace(/[ \t]+/g, ' '); // Replace multiple spaces/tabs with single space
      cleaned = cleaned.replace(/\n\s*\n/g, '\n'); // Replace multiple newlines with single newline
    } else {
      cleaned = cleaned.replace(/\s+/g, ' '); // Replace all whitespace with single space
    }
  }

  // Remove special characters (keep basic punctuation)
  if (removeSpecialChars) {
    cleaned = cleaned.replace(/[^\w\s.,!?;:()\-'"]/g, '');
  }

  // Trim
  cleaned = cleaned.trim();

  // Truncate if needed
  if (maxLength && cleaned.length > maxLength) {
    cleaned = cleaned.substring(0, maxLength).trim();
    // Try to end at a word boundary
    const lastSpace = cleaned.lastIndexOf(' ');
    if (lastSpace > maxLength * 0.8) {
      cleaned = cleaned.substring(0, lastSpace);
    }
    cleaned += '...';
  }

  return cleaned;
}

/**
 * Extract keywords from text using simple frequency analysis
 * @param {string} text - Text to analyze
 * @param {Object} options - Extraction options
 * @returns {Array} - Array of keywords with scores
 */
function extractKeywords(text, options = {}) {
  const {
    minLength = 3,
    maxKeywords = 10,
    excludeCommon = true
  } = options;

  if (!text || typeof text !== 'string') {
    return [];
  }

  // Common words to exclude
  const commonWords = new Set([
    'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
    'will', 'would', 'could', 'should', 'may', 'might', 'can', 'must', 'shall',
    'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
    'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
    'what', 'when', 'where', 'why', 'how', 'which', 'who', 'whom', 'whose',
    'if', 'then', 'else', 'than', 'as', 'so', 'too', 'very', 'just', 'now', 'here', 'there'
  ]);

  // Clean and tokenize text
  const words = text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(word => 
      word.length >= minLength && 
      (!excludeCommon || !commonWords.has(word))
    );

  // Count word frequencies
  const wordCounts = {};
  words.forEach(word => {
    wordCounts[word] = (wordCounts[word] || 0) + 1;
  });

  // Convert to array and sort by frequency
  const keywords = Object.entries(wordCounts)
    .map(([word, count]) => ({
      word,
      count,
      score: count / words.length // Normalize by total words
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, maxKeywords);

  return keywords;
}

/**
 * Estimate token count for text (rough approximation)
 * @param {string} text - Text to analyze
 * @returns {number} - Estimated token count
 */
function estimateTokenCount(text) {
  if (!text || typeof text !== 'string') {
    return 0;
  }

  // Rough approximation: 1 token ≈ 4 characters for English
  // This varies by language and tokenizer, but gives a reasonable estimate
  return Math.ceil(text.length / 4);
}

/**
 * Split text into chunks for processing
 * @param {string} text - Text to split
 * @param {Object} options - Splitting options
 * @returns {Array} - Array of text chunks
 */
function splitTextIntoChunks(text, options = {}) {
  const {
    maxChunkSize = 2000,
    overlap = 200,
    preserveSentences = true
  } = options;

  if (!text || text.length <= maxChunkSize) {
    return [text];
  }

  const chunks = [];
  let start = 0;

  while (start < text.length) {
    let end = start + maxChunkSize;
    
    if (end >= text.length) {
      chunks.push(text.substring(start));
      break;
    }

    // Try to end at a sentence boundary
    if (preserveSentences) {
      const sentenceEnd = text.lastIndexOf('.', end);
      const questionEnd = text.lastIndexOf('?', end);
      const exclamationEnd = text.lastIndexOf('!', end);
      
      const bestEnd = Math.max(sentenceEnd, questionEnd, exclamationEnd);
      if (bestEnd > start + maxChunkSize * 0.5) {
        end = bestEnd + 1;
      }
    }

    chunks.push(text.substring(start, end));
    start = end - overlap;
  }

  return chunks;
}

module.exports = {
  detectLanguage,
  getSupportedLanguages,
  isValidLanguageCode,
  getLanguageName,
  getNativeLanguageName,
  cleanTextForAI,
  extractKeywords,
  estimateTokenCount,
  splitTextIntoChunks
};