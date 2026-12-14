// A chave é definida em config.js (ficheiro local ignorado pelo Git)
// e exposta globalmente como window.OPENWEATHER_API_KEY.
const OPENWEATHER_API_KEY = window.OPENWEATHER_API_KEY || "SUBSTITUI_PELA_TUA_CHAVE_OPENWEATHER";

/* ==========================================================================
   Configuração
   ========================================================================== */

const WEATHER_API = "https://api.openweathermap.org/data/2.5";
const DEFAULT_CITY = "Porto";
const FORECAST_POINTS = 16; // 16 × 3 h = 48 horas
const WEEKDAYS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

const FALLBACK_IMAGES = [
    "https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1480714378408-67cf0d13bc1b?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1514924013411-cbf25faa35bb?auto=format&fit=crop&w=1600&q=80",
    "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=1600&q=80"
];

const BAD_IMAGE_PATTERN = /(?:^|[^a-z0-9])(flag|bandeira|coat|bras[aã]o|escudo|coa|seal|selo|logo|icon|mapa?|locator|diagram|graph|chart|symbol|commons|wikimedia|disambig|question|arrow|screenshot|montage|collage)(?:[^a-z0-9]|$)/i;

/* ==========================================================================
   Estado
   ========================================================================== */

const state = {
    requestId: 0,
    heroToken: 0,
    heroLayer: "a",
    forecastChart: null,
    activeCity: null
};

const els = {
    nav: document.getElementById("mainNav"),
    navCollapse: document.getElementById("navContent"),
    searchForm: document.getElementById("searchForm"),
    cityInput: document.getElementById("cityInput"),
    geoBtn: document.getElementById("geoBtn"),
    alertContainer: document.getElementById("alertContainer"),

    weatherCard: document.getElementById("weatherCard"),
    localDate: document.getElementById("localDate"),
    cityName: document.getElementById("cityName"),
    countryName: document.getElementById("countryName"),
    weatherIcon: document.getElementById("weatherIcon"),
    temperature: document.getElementById("temperature"),
    weatherDesc: document.getElementById("weatherDesc"),
    updatedAt: document.getElementById("updatedAt"),
    feelsLike: document.getElementById("feelsLike"),
    humidity: document.getElementById("humidity"),
    windSpeed: document.getElementById("windSpeed"),
    syncSpinner: document.getElementById("syncSpinner"),
    syncText: document.getElementById("syncText"),

    galleryCity: document.getElementById("galleryCity"),
    carousel: document.getElementById("cityCarousel"),

    forecastCityLabel: document.getElementById("forecastCityLabel"),
    forecastRange: document.getElementById("forecastRange"),
    forecastCanvas: document.getElementById("forecastChart")
};

let alertTimeout = null;

/* ==========================================================================
   Arranque
   ========================================================================== */

function init() {
    document.getElementById("footerYear").textContent = new Date().getFullYear();

    setupNavbar();
    setupSearch();
    setupSmoothScrollLinks();
    setChartDefaults();

    // 1. Tentar geolocalização; 2. cair para a cidade padrão.
    locateUser({ silent: true });
}

/* ==========================================================================
   Navegação
   ========================================================================== */

function setupNavbar() {
    const onScroll = () => {
        els.nav.classList.toggle("scrolled", window.scrollY > 24);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    setupScrollSpy();
}

function setupScrollSpy() {
    if (!("IntersectionObserver" in window)) return;

    const links = [...document.querySelectorAll(".nav-links .nav-link")];
    const sections = links
        .map((link) => document.querySelector(link.getAttribute("href")))
        .filter(Boolean);

    if (!sections.length) return;

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                links.forEach((link) => {
                    link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
                });
            });
        },
        { rootMargin: "-40% 0px -55% 0px", threshold: 0 }
    );

    sections.forEach((section) => observer.observe(section));
}

function setupSmoothScrollLinks() {
    document.querySelectorAll('.nav-links .nav-link, .navbar-brand, .scroll-cue').forEach((link) => {
        link.addEventListener("click", closeMobileMenu);
    });
}

function closeMobileMenu() {
    if (els.navCollapse?.classList.contains("show")) {
        bootstrap.Collapse.getOrCreateInstance(els.navCollapse).hide();
    }
}

function setupSearch() {
    els.searchForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const city = els.cityInput.value.trim();

        if (!city) {
            showAlert("Escreve o nome de uma cidade para pesquisar.");
            els.cityInput.focus();
            return;
        }

        els.cityInput.blur();
        closeMobileMenu();
        loadCity(city);
    });

    els.geoBtn.addEventListener("click", () => {
        closeMobileMenu();
        locateUser({ silent: false });
    });
}

/* ==========================================================================
   Localização e carregamento
   ========================================================================== */

function locateUser({ silent = false } = {}) {
    const token = ++state.requestId;

    if (!("geolocation" in navigator)) {
        if (!silent) showAlert("O teu navegador não suporta geolocalização. A mostrar Porto.");
        loadCity(DEFAULT_CITY);
        return;
    }

    setLoading(true, "A obter a tua localização…");

    try {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                if (token !== state.requestId) return;
                const { latitude, longitude } = position.coords;
                loadCity(null, { lat: latitude, lon: longitude });
            },
            () => {
                if (token !== state.requestId) return;
                if (!silent) showAlert("Não foi possível obter a localização. A mostrar Porto.");
                loadCity(DEFAULT_CITY);
            },
            { enableHighAccuracy: false, timeout: 7000, maximumAge: 600000 }
        );
    } catch (error) {
        if (!silent) showAlert("Não foi possível aceder à tua localização. A mostrar Porto.");
        loadCity(DEFAULT_CITY);
    }
}

async function loadCity(rawQuery, coords = null) {
    const cityQuery = (rawQuery || "").trim();

    if (!coords && !cityQuery) {
        showAlert("Escreve o nome de uma cidade para pesquisar.");
        return;
    }

    const token = ++state.requestId;
    clearAlert();
    setLoading(true, coords ? "A obter o tempo da tua localização…" : "A obter o tempo…");

    const location = coords
        ? `lat=${encodeURIComponent(coords.lat)}&lon=${encodeURIComponent(coords.lon)}`
        : `q=${encodeURIComponent(cityQuery)}`;

    try {
        // Tempo atual e previsão em paralelo.
        const [weatherResult, forecastResult] = await Promise.allSettled([
            fetchJSON(buildWeatherUrl("weather", location)),
            fetchJSON(buildWeatherUrl("forecast", location))
        ]);

        if (token !== state.requestId) return;

        if (weatherResult.status === "rejected") {
            throw weatherResult.reason;
        }

        const weather = weatherResult.value;
        const cityName = weather.name || cityQuery || DEFAULT_CITY;

        state.activeCity = {
            name: cityName,
            country: weather.sys?.country || ""
        };

        renderCurrentWeather(weather);

        if (forecastResult.status === "fulfilled") {
            renderForecastChart(forecastResult.value, cityName);
        } else {
            clearForecastChart();
            showAlert("O tempo atual foi atualizado, mas não foi possível obter a previsão.");
        }

        // Imagens da Wikipédia para a galeria e para o fundo do hero.
        setLoading(true, "A carregar imagens da cidade…");
        const images = await getCityImages(cityName);

        if (token !== state.requestId) return;

        renderGallery(images, cityName);
        applyHeroImage(images[0]?.url);

        if (els.galleryCity) els.galleryCity.textContent = cityName;
        if (els.forecastCityLabel) els.forecastCityLabel.textContent = cityName;
        document.title = `${cityName} · Meteo`;

        setLoading(false);
    } catch (error) {
        if (token !== state.requestId) return;

        console.error("[Meteo]", error);
        setLoading(false, "Falha ao atualizar");
        showAlert(error?.message || "Não foi possível obter os dados. Tenta novamente.");
    }
}

function buildWeatherUrl(endpoint, location) {
    return `${WEATHER_API}/${endpoint}?${location}&appid=${OPENWEATHER_API_KEY}&units=metric&lang=pt`;
}

/* ==========================================================================
   Tempo atual
   ========================================================================== */

function renderCurrentWeather(data) {
    const weather = data.weather?.[0] || {};
    const country = getCountryName(data.sys?.country);

    els.cityName.textContent = data.name || DEFAULT_CITY;
    els.countryName.textContent = country;
    els.temperature.textContent = Math.round(data.main?.temp ?? 0);
    els.weatherDesc.textContent = capitalize(weather.description || "—");
    els.feelsLike.textContent = `${Math.round(data.main?.feels_like ?? 0)} °C`;
    els.humidity.textContent = `${data.main?.humidity ?? 0}%`;
    els.windSpeed.textContent = `${Math.round((data.wind?.speed ?? 0) * 3.6)} km/h`;
    els.localDate.textContent = formatLocalDate(data.dt, data.timezone);
    els.updatedAt.textContent = `Dados das ${formatLocalTime(data.dt, data.timezone)} (hora local)`;

    if (weather.icon) {
        els.weatherIcon.src = `https://openweathermap.org/img/wn/${weather.icon}@4x.png`;
        els.weatherIcon.alt = `Estado do tempo: ${capitalize(weather.description || "")}`;
    }
}

function getCountryName(code) {
    if (!code) return "—";

    try {
        const displayNames = new Intl.DisplayNames(["pt"], { type: "region" });
        return displayNames.of(code) || code;
    } catch (error) {
        return code;
    }
}

function formatLocalDate(dt, timezoneOffset = 0) {
    if (!dt) return "—";

    const date = new Date((dt + timezoneOffset) * 1000);
    const text = date.toLocaleDateString("pt-PT", {
        weekday: "long",
        day: "numeric",
        month: "long",
        timeZone: "UTC"
    });

    return capitalize(text);
}

function formatLocalTime(dt, timezoneOffset = 0) {
    if (!dt) return "—";

    const date = new Date((dt + timezoneOffset) * 1000);
    return date.toLocaleTimeString("pt-PT", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "UTC"
    });
}

function capitalize(text) {
    const value = String(text || "");
    return value ? value.charAt(0).toUpperCase() + value.slice(1) : "";
}

/* ==========================================================================
   Previsões / Chart.js
   ========================================================================== */

function setChartDefaults() {
    if (!window.Chart) return;

    Chart.defaults.font.family = '"Outfit", system-ui, sans-serif';
    Chart.defaults.color = "#93a3b8";
}

function renderForecastChart(forecast, cityName) {
    if (!window.Chart) {
        showAlert("O gráfico não pôde ser carregado. Verifica a tua ligação à internet.");
        return;
    }

    const list = (forecast.list || []).slice(0, FORECAST_POINTS);
    if (!list.length || !els.forecastCanvas) return;

    const timezone = forecast.city?.timezone || 0;
    const labels = list.map((item) => formatForecastLabel(item.dt, timezone));
    const temps = list.map((item) => Math.round((item.main?.temp ?? 0) * 10) / 10);
    const descriptions = list.map((item) =>
        capitalize(item.weather?.[0]?.description || "Sem descrição")
    );

    const minTemp = Math.min(...temps);
    const maxTemp = Math.max(...temps);

    // Garante que o gráfico anterior não fica sobreposto.
    clearForecastChart();

    const ctx = els.forecastCanvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, els.forecastCanvas.parentElement?.clientHeight || 340);
    gradient.addColorStop(0, "rgba(56, 189, 248, 0.38)");
    gradient.addColorStop(0.6, "rgba(56, 189, 248, 0.12)");
    gradient.addColorStop(1, "rgba(56, 189, 248, 0)");

    state.forecastChart = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Temperatura",
                    data: temps,
                    borderColor: "#38bdf8",
                    backgroundColor: gradient,
                    fill: true,
                    borderWidth: 2.5,
                    tension: 0.38,
                    pointRadius: 0,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: "#0b1220",
                    pointHoverBorderColor: "#38bdf8",
                    pointHoverBorderWidth: 2.5,
                    pointHitRadius: 18
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { duration: 700, easing: "easeOutQuart" },
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(8, 13, 22, 0.96)",
                    borderColor: "rgba(255, 255, 255, 0.12)",
                    borderWidth: 1,
                    titleColor: "#eef4fc",
                    bodyColor: "#cbd5e1",
                    padding: 12,
                    cornerRadius: 10,
                    displayColors: false,
                    callbacks: {
                        title: (items) => (items.length ? labels[items[0].dataIndex] : ""),
                        label: (item) => `${item.formattedValue} °C · ${descriptions[item.dataIndex]}`
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: {
                        color: "#7f8ea3",
                        maxRotation: 0,
                        autoSkip: true,
                        maxTicksLimit: 8,
                        font: { size: 11 }
                    }
                },
                y: {
                    grid: { color: "rgba(255, 255, 255, 0.06)" },
                    border: { display: false },
                    suggestedMin: minTemp - 2,
                    suggestedMax: maxTemp + 2,
                    ticks: {
                        color: "#7f8ea3",
                        callback: (value) => `${value}°`,
                        font: { size: 11 }
                    }
                }
            }
        }
    });

    els.forecastRange.textContent = `${Math.round(minTemp)}° – ${Math.round(maxTemp)}°`;
    els.forecastCityLabel.textContent = forecast.city?.name || cityName;
}

function clearForecastChart() {
    if (state.forecastChart) {
        state.forecastChart.destroy();
        state.forecastChart = null;
    }

    if (els.forecastRange) els.forecastRange.textContent = "—";
}

function formatForecastLabel(dt, timezoneOffset = 0) {
    const date = new Date((dt + timezoneOffset) * 1000);
    const day = WEEKDAYS[date.getUTCDay()];
    const hours = String(date.getUTCHours()).padStart(2, "0");
    return `${day} ${hours}h`;
}

/* ==========================================================================
   Galeria e imagens da Wikipédia
   ========================================================================== */

async function getCityImages(city) {
    const images = [];
    const seen = new Set();

    const push = (url, source = "wiki") => {
        if (!url) return;

        const absolute = normalizeImageUrl(url);
        const key = imageKey(absolute);

        if (!key || seen.has(key)) return;
        seen.add(key);
        images.push({ url: absolute, alt: `Vista de ${city}`, source });
    };

    // 1. Wikipédia em português; 2. Wikipédia em inglês como alternativa.
    for (const lang of ["pt", "en"]) {
        if (images.length >= 3) break;

        try {
            const found = await fetchWikipediaImages(city, lang);
            found.forEach((url) => push(url, "wiki"));
        } catch (error) {
            console.warn(`[Meteo] Imagens da Wikipédia (${lang}) indisponíveis.`, error);
        }
    }

    // 3. Fallback genérico de paisagem/cidade.
    const offset = hashString(city) % FALLBACK_IMAGES.length;
    for (let i = 0; images.length < 3 && i < FALLBACK_IMAGES.length; i += 1) {
        push(FALLBACK_IMAGES[(offset + i) % FALLBACK_IMAGES.length], "fallback");
    }

    return images.slice(0, 3);
}

async function fetchWikipediaImages(city, lang) {
    const api = `https://${lang}.wikipedia.org/w/api.php`;
    const results = [];

    // Página exata da cidade (segue redirecionamentos).
    const directData = await fetchJSON(
        `${api}?action=query&titles=${encodeURIComponent(city)}&redirects=1` +
        "&prop=pageimages&piprop=thumbnail|original&pithumbsize=1600&format=json&origin=*"
    );

    let page = Object.values(directData?.query?.pages || {}).find(
        (candidate) => candidate?.pageid && !("missing" in candidate)
    );

    // Se não existir página com o nome exato, procura.
    if (!page) {
        const searchData = await fetchJSON(
            `${api}?action=query&generator=search&gsrsearch=${encodeURIComponent(city)}` +
            "&gsrnamespace=0&gsrlimit=5&prop=pageimages&piprop=thumbnail|original" +
            "&pithumbsize=1600&format=json&origin=*"
        );

        const candidates = Object.values(searchData?.query?.pages || {}).sort(
            (a, b) => (a.index ?? 0) - (b.index ?? 0)
        );

        if (!candidates.length) return results;

        page = candidates[0];

        // Outros resultados da pesquisa podem render imagens adicionais.
        candidates.slice(1).forEach((candidate) => {
            const source = candidate.thumbnail?.source || candidate.original?.source;
            if (source && !isBadImageName(source)) results.push(source);
        });
    }

    const lead = page.thumbnail?.source || page.original?.source;
    if (lead && !isBadImageName(lead)) results.unshift(lead);

    // Lista de media da página principal (geralmente a melhor fonte de variedade).
    if (page.title) {
        try {
            const title = encodeURIComponent(page.title.replace(/ /g, "_"));
            const media = await fetchJSON(
                `https://${lang}.wikipedia.org/api/rest_v1/page/media-list/${title}`
            );

            (media?.items || []).forEach((item) => {
                if (item.type !== "image" || item.showInGallery === false) return;
                if (isBadImageName(item.title || "")) return;

                const srcset = item.srcset || [];
                const best = srcset[srcset.length - 1];
                if (!best?.src) return;
                if (/\.svg(\.png)?(\?|$)/i.test(best.src)) return;
                if (isLowResolutionImage(best.src)) return;

                results.push(best.src);
            });
        } catch (error) {
            // A lista de media é opcional: as lead images continuam válidas.
            console.warn("[Meteo] Lista de media da Wikipédia indisponível.", error);
        }
    }

    return results;
}

function isBadImageName(name) {
    let value = String(name || "");

    try {
        value = decodeURIComponent(value);
    } catch (error) {
        // Mantém o valor original se a descodificação falhar.
    }

    value = value.split("?")[0];
    value = value.substring(value.lastIndexOf("/") + 1);
    value = value.replace(/^\d+px-/, "").replace(/_/g, " ");

    return BAD_IMAGE_PATTERN.test(value) || /\.svg(\.png)?$/i.test(value);
}

function isLowResolutionImage(url) {
    const match = String(url || "").match(/\/(\d+)px-/);
    return Boolean(match && Number(match[1]) < 800);
}

function normalizeImageUrl(url) {
    if (!url) return "";

    let value = String(url);

    if (value.startsWith("//")) value = `https:${value}`;
    if (value.startsWith("http:")) value = value.replace(/^http:/, "https:");

    return value;
}

function imageKey(url) {
    try {
        const withoutQuery = normalizeImageUrl(url).split("?")[0];
        let file = withoutQuery.substring(withoutQuery.lastIndexOf("/") + 1);
        file = decodeURIComponent(file).replace(/^\d+px-/, "").toLowerCase();
        return file;
    } catch (error) {
        return normalizeImageUrl(url).toLowerCase();
    }
}

function hashString(text) {
    let hash = 0;

    for (let i = 0; i < text.length; i += 1) {
        hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    }

    return hash;
}

function renderGallery(images, cityName) {
    if (!els.carousel) return;

    const items = els.carousel.querySelectorAll(".carousel-item");

    images.slice(0, items.length).forEach((image, index) => {
        const item = items[index];
        const img = item.querySelector("img");
        if (!img) return;

        img.onerror = () => {
            img.onerror = null;
            img.src = FALLBACK_IMAGES[index % FALLBACK_IMAGES.length];
        };

        img.src = image.url;
        img.alt = `Vista de ${cityName} — imagem ${index + 1}`;

        const caption = item.querySelector(".slide-city");
        if (caption) caption.textContent = cityName;

        const credit = item.querySelector(".credit-text");
        if (credit) {
            credit.textContent = image.source === "fallback"
                ? "Unsplash · imagem genérica"
                : "Wikipédia · Wikimedia Commons";
        }
    });

    if (window.bootstrap?.Carousel) {
        bootstrap.Carousel.getOrCreateInstance(els.carousel).to(0);
    }
}

function applyHeroImage(url) {
    if (!url) return;

    const token = ++state.heroToken;
    const nextLayer = state.heroLayer === "a" ? "b" : "a";
    const nextEl = document.getElementById(nextLayer === "a" ? "heroBgA" : "heroBgB");
    const currentEl = document.getElementById(nextLayer === "a" ? "heroBgB" : "heroBgA");

    if (!nextEl || !currentEl) return;

    const loader = new Image();

    loader.onload = () => {
        if (token !== state.heroToken) return;

        nextEl.style.backgroundImage = `url("${url}")`;
        nextEl.classList.add("active");
        currentEl.classList.remove("active");
        state.heroLayer = nextLayer;
    };

    loader.onerror = () => {
        if (token !== state.heroToken) return;

        // Se a imagem da Wikipédia falhar, usa a primeira imagem genérica.
        if (url !== FALLBACK_IMAGES[0]) {
            applyHeroImage(FALLBACK_IMAGES[0]);
        }
    };

    loader.src = url;
}

/* ==========================================================================
   Pedidos e mensagens
   ========================================================================== */

async function fetchJSON(url) {
    let response;

    try {
        response = await fetch(url);
    } catch (error) {
        throw new Error("Sem ligação à internet. Verifica a tua rede e tenta novamente.");
    }

    if (!response.ok) {
        if (response.status === 404) {
            throw new Error("Cidade não encontrada. Verifica o nome e tenta outra vez.");
        }

        if (response.status === 401) {
            throw new Error("A chave da API do OpenWeather não é válida.");
        }

        if (response.status === 429) {
            throw new Error("Demasiados pedidos. Aguarda um momento e tenta novamente.");
        }

        let detail = "";

        try {
            const data = await response.json();
            detail = data?.message || data?.error || "";
        } catch (error) {
            // Corpo de erro não é JSON — ignora.
        }

        throw new Error(detail || `O serviço respondeu com um erro (${response.status}).`);
    }

    try {
        return await response.json();
    } catch (error) {
        throw new Error("A resposta do serviço é inválida. Tenta novamente.");
    }
}

function setLoading(isLoading, message) {
    document.body.classList.toggle("is-loading", isLoading);
    els.searchForm?.classList.toggle("is-searching", isLoading);

    if (els.syncSpinner) {
        els.syncSpinner.classList.toggle("d-none", !isLoading);
    }

    if (message) {
        els.syncText.textContent = message;
    } else if (!isLoading) {
        els.syncText.textContent = "Sincronizado";
    }
}

function showAlert(message) {
    if (!els.alertContainer) return;

    clearTimeout(alertTimeout);
    els.alertContainer.innerHTML = "";

    const alert = document.createElement("div");
    alert.className = "alert alert-dismissible fade show";
    alert.setAttribute("role", "alert");

    const icon = document.createElement("i");
    icon.className = "bi bi-exclamation-triangle-fill";
    icon.setAttribute("aria-hidden", "true");

    const text = document.createElement("span");
    text.className = "alert-message";
    text.textContent = message;

    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn-close";
    close.setAttribute("data-bs-dismiss", "alert");
    close.setAttribute("aria-label", "Fechar");

    alert.append(icon, text, close);
    els.alertContainer.append(alert);

    alertTimeout = setTimeout(() => {
        if (window.bootstrap?.Alert) {
            bootstrap.Alert.getOrCreateInstance(alert).close();
        } else {
            alert.remove();
        }
    }, 6500);
}

function clearAlert() {
    clearTimeout(alertTimeout);

    if (els.alertContainer) {
        els.alertContainer.innerHTML = "";
    }
}

/* ==========================================================================
   Inicialização
   ========================================================================== */

init();
