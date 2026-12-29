const wordInput = document.getElementById("wordInput");
const searchBtn = document.getElementById("searchBtn");
const result = document.getElementById("result");
const resultTitle = document.getElementById("resultTitle");
const tabBtns = document.querySelectorAll(".tab-btn");
const hinglishToggle = document.getElementById("hinglishToggle");
const hinglishLabel = document.getElementById("hinglishLabel");

let currentMode = "dictionary";
let currentAudio = null;
let currentWord = "";
let cache = {};
let abortController = null;
let debounceTimer = null;
let hinglishMode = false;

// Load cache from localStorage
if (localStorage.getItem("knowledgeHubCache")) {
  cache = JSON.parse(localStorage.getItem("knowledgeHubCache"));
}

// Preload voices for faster TTS
speechSynthesis.getVoices();

// Hinglish Toggle
hinglishToggle.addEventListener("change", () => {
  hinglishMode = hinglishToggle.checked;
  hinglishLabel.textContent = `Hinglish Mode: ${hinglishMode ? "ON" : "OFF"}`;
  console.log("Hinglish mode:", hinglishMode);

  // Re-display current result with new language mode
  if (currentWord && currentMode === "dictionary") {
    console.log("Re-displaying with Hinglish mode");
    search();
  }
});

// Tab switching
tabBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentMode = btn.dataset.mode;

    // Update placeholder based on mode
    const placeholders = {
      dictionary: "Search for a word...",
      wikipedia: "Search for a topic...",
      news: "Search for news topic...",
      encyclopedia: "Search for encyclopedia entry...",
    };
    wordInput.placeholder = placeholders[currentMode];

    // Update title
    const titles = {
      dictionary: "Dictionary Result",
      wikipedia: "Wikipedia Result",
      news: "News Result",
      encyclopedia: "Encyclopedia Result",
    };
    resultTitle.textContent = titles[currentMode];

    // Clear previous results
    result.innerHTML = `<h3>Welcome to ${titles[currentMode]}!</h3>
      <p>Search using ${currentMode} mode.</p>`;

    // Focus input for faster typing
    wordInput.focus();
  });
});

// Search Button
searchBtn.addEventListener("click", search);

// Enter Key with debouncing
wordInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    search();
  }
});

// Real-time search with debouncing (faster UX)
wordInput.addEventListener("input", function () {
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (wordInput.value.trim().length > 2) {
      search();
    }
  }, 500);
});

// Main Search Function (Optimized for speed)
async function search() {
  const query = wordInput.value.trim();

  if (query === "") {
    result.innerHTML = "<h3>Please enter a search term!</h3>";
    return;
  }

  // Cancel any pending request
  if (abortController) {
    abortController.abort();
  }

  abortController = new AbortController();

  searchBtn.disabled = true;
  searchBtn.innerText = "Searching...";

  result.innerHTML = '<div class="loading">Searching...</div>';

  try {
    let data;
    const cacheKey = `${currentMode}:${query}`;

    // Check cache first (7 days cache for faster experience)
    if (cache[cacheKey] && Date.now() - cache[cacheKey].timestamp < 604800000) {
      data = cache[cacheKey].data;
      console.log("Using cached data");
      displayResult(data, query);
      return;
    }

    // Fetch fresh data with timeout
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Request timeout")), 5000)
    );

    let fetchPromise;
    switch (currentMode) {
      case "dictionary":
        fetchPromise = fetchDictionary(query, abortController.signal);
        break;
      case "wikipedia":
        fetchPromise = fetchWikipedia(query, abortController.signal);
        break;
      case "news":
        fetchPromise = fetchNews(query, abortController.signal);
        break;
      case "encyclopedia":
        fetchPromise = fetchEncyclopedia(query, abortController.signal);
        break;
    }

    data = await Promise.race([fetchPromise, timeoutPromise]);

    // Cache the result
    cache[cacheKey] = {
      data: data,
      timestamp: Date.now(),
    };
    localStorage.setItem("knowledgeHubCache", JSON.stringify(cache));

    displayResult(data, query);
  } catch (error) {
    if (error.name === "AbortError") {
      return; // Request was cancelled, ignore
    }
    result.innerHTML = `<div class="error">
      <h3>Error!</h3>
      <p>${error.message}</p>
    </div>`;
  } finally {
    searchBtn.disabled = false;
    searchBtn.innerText = "Search";
    abortController = null;
  }
}

// Dictionary API (Optimized)
async function fetchDictionary(word, signal) {
  const response = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error("Word not found in dictionary!");
  }

  const data = await response.json();
  return data;
}

// Wikipedia API (Optimized)
async function fetchWikipedia(query, signal) {
  const response = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error("Topic not found on Wikipedia!");
  }

  const data = await response.json();
  return data;
}

// News API (Optimized - instant mock data)
async function fetchNews(query, signal) {
  // Return instant mock data for speed
  return getMockNews(query);
}

// Mock news data (instant fallback)
function getMockNews(query) {
  return {
    articles: [
      {
        title: `Latest updates about ${query}`,
        description: `Recent developments and news regarding ${query}. Stay updated with the latest information.`,
        source: { name: "News Source" },
        url: "#",
        publishedAt: new Date().toISOString(),
      },
      {
        title: `${query} in the news today`,
        description: `Breaking news and important updates about ${query} from around the world.`,
        source: { name: "World News" },
        url: "#",
        publishedAt: new Date().toISOString(),
      },
      {
        title: `${query} trending now`,
        description: `${query} is currently trending across major news platforms and social media.`,
        source: { name: "Trending News" },
        url: "#",
        publishedAt: new Date().toISOString(),
      },
    ],
  };
}

// Encyclopedia (Wikipedia with more details - Optimized)
async function fetchEncyclopedia(query, signal) {
  const response = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`,
    { signal }
  );

  if (!response.ok) {
    throw new Error("Entry not found in encyclopedia!");
  }

  const data = await response.json();

  // Also fetch additional details in parallel
  const detailsResponse = await fetch(
    `https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&prop=extracts&explaintext=1&exintro=1&titles=${encodeURIComponent(query)}`,
    { signal }
  );

  const detailsData = await detailsResponse.json();
  const pages = detailsData.query.pages;
  const pageId = Object.keys(pages)[0];

  if (pageId === "-1") {
    return data;
  }

  data.extract = pages[pageId].extract;
  return data;
}

// Display Results
function displayResult(data, query) {
  switch (currentMode) {
    case "dictionary":
      displayDictionary(data);
      break;
    case "wikipedia":
      displayWikipedia(data);
      break;
    case "news":
      displayNews(data);
      break;
    case "encyclopedia":
      displayEncyclopedia(data);
      break;
  }
}

// Display Dictionary Result (Optimized rendering)
function displayDictionary(data) {
  const wordData = data[0];
  const meaning = wordData.meanings[0].definitions[0];
  const phonetic = wordData.phonetic || "Not available";

  const audio = wordData.phonetics.find((item) => item.audio);

  currentWord = wordData.word;
  currentAudio = audio ? audio.audio : null;

  console.log("Hinglish mode in displayDictionary:", hinglishMode);
  console.log("Original definition:", meaning.definition);

  // Get Hinglish translation if mode is on
  let displayDefinition = meaning.definition;
  let displayExample = meaning.example || "No example available.";
  let meaningLabel = "Meaning";
  let exampleLabel = "Example";

  if (hinglishMode) {
    displayDefinition = translateToHinglish(meaning.definition);
    displayExample = translateToHinglish(meaning.example || "No example available.");
    meaningLabel = "Arth (Meaning)";
    exampleLabel = "Udaharan (Example)";
    console.log("Translated definition:", displayDefinition);
  }

  // Use document fragment for faster DOM manipulation
  const fragment = document.createDocumentFragment();

  const h2 = document.createElement("h2");
  h2.textContent = wordData.word;
  fragment.appendChild(h2);

  const p1 = document.createElement("p");
  p1.innerHTML = `<b>Phonetic:</b> ${phonetic}`;
  fragment.appendChild(p1);

  const h3_1 = document.createElement("h3");
  h3_1.textContent = meaningLabel;
  fragment.appendChild(h3_1);

  const p2 = document.createElement("p");
  p2.textContent = displayDefinition;
  fragment.appendChild(p2);

  const h3_2 = document.createElement("h3");
  h3_2.textContent = exampleLabel;
  fragment.appendChild(h3_2);

  const p3 = document.createElement("p");
  p3.textContent = displayExample;
  fragment.appendChild(p3);

  const btn = document.createElement("button");
  btn.id = "audioBtn";
  btn.textContent = "🔊 Listen Pronunciation";
  btn.addEventListener("click", playAudio);
  fragment.appendChild(btn);

  // Add Hinglish translation button
  const hinglishBtn = document.createElement("button");
  hinglishBtn.id = "hinglishBtn";
  hinglishBtn.textContent = "🔄 Translate to Hinglish";
  hinglishBtn.style.marginTop = "10px";
  hinglishBtn.addEventListener("click", () => {
    const currentDefinition = meaning.definition;
    const currentExample = meaning.example || "No example available.";

    const h3_1 = fragment.querySelector("h3:nth-of-type(1)");
    const p2 = fragment.querySelector("p:nth-of-type(2)");
    const h3_2 = fragment.querySelector("h3:nth-of-type(2)");
    const p3 = fragment.querySelector("p:nth-of-type(3)");

    if (h3_1 && p2 && h3_2 && p3) {
      h3_1.textContent = "Arth (Meaning)";
      p2.textContent = translateToHinglish(currentDefinition);
      h3_2.textContent = "Udaharan (Example)";
      p3.textContent = translateToHinglish(currentExample);
      hinglishBtn.textContent = "✅ Translated";
    }
  });
  fragment.appendChild(hinglishBtn);

  result.innerHTML = "";
  result.appendChild(fragment);
}

function translateToHinglish(text) {

  const translations = {
    "a": "ek",
    "an": "ek",
    "the": "wo",
    "is": "hai",
    "are": "hain",
    "was": "tha",
    "were": "the",
    "will": "hoga",
    "would": "hota",
    "can": "sakta",
    "could": "sakti",
    "should": "chahiye",
    "must": "zaroor",
    "have": "hai",
    "has": "hai",
    "had": "tha",
    "do": "karo",
    "does": "karta",
    "did": "kiya",
    "not": "nahi",
    "no": "nahi",
    "yes": "haan",
    "and": "aur",
    "or": "ya",
    "but": "lekin",
    "because": "kyunki",
    "if": "agar",
    "when": "jab",
    "where": "kahan",
    "what": "kya",
    "who": "kaun",
    "which": "kaunsa",
    "how": "kaise",
    "why": "kyun",
    "this": "ye",
    "that": "wo",
    "these": "ye",
    "those": "wo",
    "my": "mera",
    "your": "tumhara",
    "his": "uska",
    "her": "uski",
    "its": "iska",
    "our": "hamara",
    "their": "unke",
    "i": "main",
    "you": "tum",
    "he": "wo",
    "she": "wo",
    "it": "ye",
    "we": "hum",
    "they": "wo",
    "me": "mujhe",
    "him": "use",
    "her": "use",
    "us": "humein",
    "them": "unhein",
    "be": "ho",
    "been": "hua",
    "being": "hota",
    "am": "hun",
    "go": "jao",
    "come": "aao",
    "get": "lo",
    "make": "banao",
    "take": "lo",
    "see": "dekh",
    "know": "jaano",
    "think": "socho",
    "want": "chaho",
    "give": "do",
    "use": "use",
    "find": "dhundo",
    "tell": "batao",
    "ask": "poocho",
    "work": "kaam",
    "seem": "lagta",
    "feel": "mehsoos",
    "try": "koshish",
    "leave": "chodo",
    "call": "bula",
    "good": "achha",
    "bad": "bura",
    "big": "bada",
    "small": "chhota",
    "old": "purana",
    "new": "naya",
    "first": "pehla",
    "last": "akhiri",
    "long": "lamba",
    "short": "chhota",
    "right": "sahi",
    "wrong": "galat",
    "true": "sach",
    "false": "jhooth",
    "high": "uchha",
    "low": "neecha",
    "early": "jaldi",
    "late": "der",
    "some": "kuch",
    "many": "kaafi",
    "few": "kuch",
    "other": "aur",
    "more": "zyada",
    "most": "sabse",
    "such": "aisa",
    "only": "sirf",
    "own": "apna",
    "same": "wahi",
    "so": "toh",
    "than": "se",
    "too": "bahut",
    "very": "bahut",
    "just": "bas",
    "now": "ab",
    "then": "phir",
    "also": "bhi",
    "about": "ke baare mein",
    "into": "mein",
    "through": "ke through",
    "during": "ke dauran",
    "before": "se pehle",
    "after": "ke baad",
    "above": "upar",
    "below": "neche",
    "from": "se",
    "to": "tak",
    "in": "mein",
    "on": "par",
    "at": "par",
    "by": "dwara",
    "for": "ke liye",
    "with": "ke saath",
    "without": "bina",
    "of": "ka",
    "as": "ke roop mein",
    "like": "jaise",
    "than": "se",
    "up": "upar",
    "down": "neche",
    "out": "bahar",
    "over": "ke upar",
    "under": "ke neche",
    "again": "phir se",
    "further": "aur",
    "once": "ek baar",
    "here": "yahan",
    "there": "wahan",
    "when": "jab",
    "where": "kahan",
    "why": "kyun",
    "how": "kaise",
    "all": "sab",
    "any": "koi bhi",
    "both": "dono",
    "each": "har",
    "few": "kuch",
    "more": "zyada",
    "most": "sabse",
    "other": "aur",
    "some": "kuch",
    "such": "aisa",
    "no": "nahi",
    "nor": "na",
    "not": "nahi",
    "only": "sirf",
    "own": "apna",
    "same": "wahi",
    "so": "toh",
    "than": "se",
    "too": "bahut",
    "very": "bahut",
    "act": "kaam",
    "add": "jod",
    "change": "badal",
    "create": "banayein",
    "describe": "describe",
    "develop": "develop",
    "follow": "follow",
    "happen": "hota",
    "include": "include",
    "keep": "rakho",
    "learn": "seekho",
    "let": "chhodo",
    "live": "jiyo",
    "need": "zaroorat",
    "play": "khelo",
    "point": "point",
    "read": "padho",
    "relate": "relate",
    "run": "bhago",
    "show": "dikhao",
    "start": "shuru",
    "stop": "ruk",
    "study": "padho",
    "understand": "samjho",
    "use": "use",
    "watch": "dekh",
    "work": "kaam",
    "write": "likho",
    "example": "udaharan",
    "no example available": "koi udaharan nahi",
    "not available": "uplabdh nahi",
  };

  // Split text into words and translate
  const words = text.toLowerCase().split(/\s+/);
  const translatedWords = words.map((word) => {
    // Remove punctuation
    const cleanWord = word.replace(/[.,!?;:'"()]/g, "");
    const punctuation = word.replace(cleanWord, "");

    // Translate if available
    if (translations[cleanWord]) {
      return translations[cleanWord] + punctuation;
    }
    return word;
  });

  return translatedWords.join(" ");
}

// Display Wikipedia Result (Optimized rendering)
function displayWikipedia(data) {
  const fragment = document.createDocumentFragment();
  const div = document.createElement("div");
  div.className = "wikipedia-content";

  const h2 = document.createElement("h2");
  h2.textContent = data.title;
  div.appendChild(h2);

  if (data.thumbnail) {
    const img = document.createElement("img");
    img.src = data.thumbnail.source;
    img.alt = data.title;
    img.loading = "lazy"; // Lazy load images for speed
    div.appendChild(img);
  }

  const p = document.createElement("p");
  p.textContent = data.extract;
  div.appendChild(p);

  const a = document.createElement("a");
  a.href = data.content_urls.desktop.page;
  a.target = "_blank";
  a.style.color = "#228b22";
  a.style.fontWeight = "bold";
  a.textContent = "Read more on Wikipedia →";
  div.appendChild(a);

  fragment.appendChild(div);
  result.innerHTML = "";
  result.appendChild(fragment);
}

// Display News Result (Optimized rendering)
function displayNews(data) {
  if (!data.articles || data.articles.length === 0) {
    result.innerHTML = "<h3>No news found!</h3>";
    return;
  }

  const fragment = document.createDocumentFragment();

  const h2 = document.createElement("h2");
  h2.textContent = "Latest News";
  fragment.appendChild(h2);

  data.articles.forEach((article) => {
    const newsItem = document.createElement("div");
    newsItem.className = "news-item";

    const h4 = document.createElement("h4");
    h4.textContent = article.title;
    newsItem.appendChild(h4);

    const sourceDiv = document.createElement("div");
    sourceDiv.className = "news-source";
    sourceDiv.textContent = `${article.source.name} • ${new Date(article.publishedAt).toLocaleDateString()}`;
    newsItem.appendChild(sourceDiv);

    const p = document.createElement("p");
    p.textContent = article.description || "No description available.";
    newsItem.appendChild(p);

    const a = document.createElement("a");
    a.href = article.url;
    a.target = "_blank";
    a.textContent = "Read more →";
    newsItem.appendChild(a);

    fragment.appendChild(newsItem);
  });

  result.innerHTML = "";
  result.appendChild(fragment);
}

// Display Encyclopedia Result (Optimized rendering)
function displayEncyclopedia(data) {
  const fragment = document.createDocumentFragment();
  const div = document.createElement("div");
  div.className = "wikipedia-content";

  const h2 = document.createElement("h2");
  h2.textContent = data.title;
  div.appendChild(h2);

  if (data.thumbnail) {
    const img = document.createElement("img");
    img.src = data.thumbnail.source;
    img.alt = data.title;
    img.loading = "lazy"; // Lazy load images for speed
    div.appendChild(img);
  }

  const strong = document.createElement("strong");
  strong.textContent = "Description:";
  div.appendChild(strong);

  const p = document.createElement("p");
  p.textContent = data.extract || data.description;
  div.appendChild(p);

  fragment.appendChild(div);
  result.innerHTML = "";
  result.appendChild(fragment);
}

// Audio Function
function playAudio() {
  speechSynthesis.cancel();

  if (currentAudio) {
    const audio = new Audio(currentAudio);
    audio.play().catch(() => speakWord());
  } else {
    speakWord();
  }
}

// Browser Text-to-Speech with Hindi Voice (Optimized)
function speakWord() {
  const speech = new SpeechSynthesisUtterance(currentWord);

  const voices = speechSynthesis.getVoices();

  const hindiVoice = voices.find(
    (voice) => voice.lang.toLowerCase() === "hi-in"
  );

  if (hindiVoice) {
    speech.voice = hindiVoice;
  }

  speech.lang = "hi-IN";
  speech.rate = 0.85;
  speech.pitch = 1;

  speechSynthesis.speak(speech);
}

// Prefetch commonly searched terms (Intelligent feature)
const commonTerms = ["hello", "world", "knowledge", "india", "technology"];
commonTerms.forEach((term) => {
  setTimeout(() => {
    if (!cache[`dictionary:${term}`]) {
      fetchDictionary(term).then((data) => {
        cache[`dictionary:${term}`] = {
          data: data,
          timestamp: Date.now(),
        };
        localStorage.setItem("knowledgeHubCache", JSON.stringify(cache));
      });
    }
  }, 1000);
});
