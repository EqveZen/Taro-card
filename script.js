// ========== TELEGRAM MINI APP INIT ==========
const tg = window.Telegram.WebApp;
tg.expand(); // Разворачиваем на весь экран
tg.setHeaderColor('#0a0a1a');
tg.setBackgroundColor('#0a0a1a');

// ========== СОСТОЯНИЕ ==========
let currentCategory = 'day';
let currentCards = [];
let selectedCard = null;
let history = JSON.parse(localStorage.getItem('tarotHistory')) || {};

// ========== ЭКРАНЫ ==========
const screens = {
    menu: document.getElementById('menu-screen'),
    selection: document.getElementById('selection-screen'),
    result: document.getElementById('result-screen')
};

function showScreen(screenName) {
    Object.values(screens).forEach(s => s.classList.remove('active'));
    screens[screenName].classList.add('active');
    
    // Вибрация при переходах (если доступно)
    if (tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('light');
    }
}

// ========== ПРОВЕРКА ДНЕВНОГО РАСКЛАДА ==========
function getNextResetTime() {
    const now = new Date();
    const reset = new Date(now);
    reset.setHours(6, 0, 0, 0);
    
    // Если сейчас уже позже 6:00 — сброс завтра
    if (now >= reset) {
        reset.setDate(reset.getDate() + 1);
    }
    
    return reset;
}

function canDoDailyReading() {
    const lastReading = localStorage.getItem('lastDailyReading');
    
    if (!lastReading) return true;
    
    const lastTime = new Date(parseInt(lastReading));
    const resetTime = new Date(lastTime);
    resetTime.setHours(6, 0, 0, 0);
    
    // Если последний расклад был до сегодняшних 6:00 — можно
    if (lastTime < resetTime) {
        // Проверяем, не пора ли уже сбросить
        const now = new Date();
        const todayReset = new Date(now);
        todayReset.setHours(6, 0, 0, 0);
        
        if (now >= todayReset) {
            return true; // Уже можно
        }
    }
    
    return false;
}

function getTimeUntilReset() {
    const now = new Date();
    const reset = getNextResetTime();
    return reset - now;
}

function formatTimeRemaining(ms) {
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((ms % (1000 * 60)) / 1000);
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function updateDailyButton() {
    const dayBtn = document.querySelector('[onclick="openLayout(\'day\')"]');
    if (!dayBtn) return;
    
    const timeUntil = getTimeUntilReset();
    
    if (canDoDailyReading()) {
        dayBtn.classList.remove('locked');
        dayBtn.innerHTML = `
            <span class="menu-icon">🌅</span>
            <span class="menu-label">На день</span>
            <span class="menu-desc">Карта дня</span>
        `;
        dayBtn.onclick = () => openLayout('day');
    } else {
        dayBtn.classList.add('locked');
        dayBtn.innerHTML = `
            <span class="menu-icon">🔒</span>
            <span class="menu-label">На день</span>
            <span class="menu-desc timer" id="daily-timer">Доступно в ${formatTimeRemaining(timeUntil)}</span>
        `;
        dayBtn.onclick = () => {
            if (tg.HapticFeedback) {
                tg.HapticFeedback.notificationOccurred('error');
            }
            // Показываем уведомление
            showLockMessage();
        };
    }
}

function showLockMessage() {
    const timeUntil = getTimeUntilReset();
    const hours = Math.floor(timeUntil / (1000 * 60 * 60));
    const minutes = Math.floor((timeUntil % (1000 * 60 * 60)) / (1000 * 60));
    
    // Создаём красивое всплывающее уведомление
    const toast = document.createElement('div');
    toast.className = 'lock-toast';
    toast.innerHTML = `
        <span class="toast-icon">🔮</span>
        <div class="toast-text">
            <strong>Расклад дня уже получен</strong>
            <p>Новый будет доступен через ${hours} ч ${minutes} мин</p>
        </div>
    `;
    document.body.appendChild(toast);
    
    // Анимация появления
    setTimeout(() => toast.classList.add('show'), 100);
    
    // Удаляем через 4 секунды
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

// ========== ТАЙМЕР ОБРАТНОГО ОТСЧЁТА ==========
let timerInterval = null;

function startTimer() {
    // Обновляем кнопку каждую секунду
    timerInterval = setInterval(() => {
        updateDailyButton();
        
        // Если таймер дошёл до нуля — обновляем
        if (canDoDailyReading()) {
            updateDailyButton();
        }
    }, 1000);
}

// ========== ОТКРЫТИЕ РАСКЛАДА ==========
function openLayout(category) {
    currentCategory = category;
    
    // Проверка для дневного расклада
    if (category === 'day' && !canDoDailyReading()) {
        showLockMessage();
        return;
    }
    
    // Генерируем 3 случайные карты
    currentCards = generateRandomCards(3);
    
    // Отображаем рубашки
    renderCardBacks();
    
    // Меняем заголовок в зависимости от категории
    const titles = {
        day: 'Карта дня',
        week: 'Расклад на неделю',
        finance: 'Финансовый расклад',
        health: 'Расклад здоровья',
        love: 'Расклад на отношения'
    };
    
    document.getElementById('selection-title').textContent = titles[category] || 'Выберите карту';
    showScreen('selection');
    
    // Вибрация
    if (tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('medium');
    }
}

// ========== ГЕНЕРАЦИЯ КАРТ ==========
function generateRandomCards(count) {
    const cards = [];
    const used = new Set();
    
    while (cards.length < count) {
        const id = Math.floor(Math.random() * 78);
        if (!used.has(id)) {
            used.add(id);
            cards.push({
                id: id,
                name: tarotData[id].name,
                image: `cards/${String(id).padStart(2, '0')}.jpg`
            });
        }
    }
    
    return cards;
}

// ========== ОТРИСОВКА РУБАШЕК ==========
function renderCardBacks() {
    const row = document.getElementById('cards-row');
    row.innerHTML = '';
    
    currentCards.forEach((card, index) => {
        const cardEl = document.createElement('div');
        cardEl.className = 'card-item';
        cardEl.innerHTML = `
            <div class="card-back">
                <div class="card-back-pattern">
                    <span class="card-back-star">✦</span>
                </div>
            </div>
        `;
        
        cardEl.addEventListener('click', () => revealCard(index, cardEl));
        row.appendChild(cardEl);
    });
}

// ========== ОТКРЫТИЕ КАРТЫ С АНИМАЦИЕЙ ==========
function revealCard(index, element) {
    if (selectedCard !== null) return; // Уже выбрана
    
    selectedCard = currentCards[index];
    
    // Вибрация
    if (tg.HapticFeedback) {
        tg.HapticFeedback.impactOccurred('heavy');
    }
    
    // Анимация переворота
    element.classList.add('flipped');
    
    setTimeout(() => {
        element.querySelector('.card-back').innerHTML = `
            <img src="${selectedCard.image}" alt="${selectedCard.name}" 
                 onerror="this.src='cards/placeholder.jpg'">
        `;
    }, 300);
    
    // Показываем результат через 1.5 секунды
    setTimeout(() => showResult(), 1500);
}

// ========== ПОКАЗ РЕЗУЛЬТАТА ==========
function showResult() {
    const category = currentCategory;
    const card = selectedCard;
    const data = tarotData[card.id];
    
    // Получаем трактовку под категорию
    const interpretation = data.interpretations[category] || data.interpretations.general;
    
    document.getElementById('result-img').src = card.image;
    document.getElementById('result-name').textContent = data.name;
    document.getElementById('result-keyword').textContent = data.keyword;
    document.getElementById('result-interpretation').innerHTML = interpretation;
    
    showScreen('result');
    
    // Сохраняем в историю
    saveToHistory(card, category);
    
    // Если это дневной расклад — блокируем
    if (category === 'day') {
        localStorage.setItem('lastDailyReading', Date.now().toString());
        updateDailyButton();
    }
    
    // Вибрация
    if (tg.HapticFeedback) {
        tg.HapticFeedback.notificationOccurred('success');
    }
}

// ========== СОХРАНЕНИЕ ИСТОРИИ ==========
function saveToHistory(card, category) {
    const entry = {
        cardId: card.id,
        cardName: tarotData[card.id].name,
        category: category,
        date: new Date().toISOString()
    };
    
    const history = JSON.parse(localStorage.getItem('tarotHistory') || '[]');
    history.unshift(entry);
    
    // Храним последние 50 раскладов
    if (history.length > 50) history.pop();
    
    localStorage.setItem('tarotHistory', JSON.stringify(history));
}

// ========== НАВИГАЦИЯ ==========
function goToMenu() {
    selectedCard = null;
    showScreen('menu');
    updateDailyButton();
}

function goToSelection() {
    selectedCard = null;
    currentCards = generateRandomCards(3);
    renderCardBacks();
    showScreen('selection');
}

// ========== ПОДЕЛИТЬСЯ ==========
function shareResult() {
    const card = selectedCard;
    const text = `🔮 Моя карта дня: ${tarotData[card.id].name}\n\n${tarotData[card.id].keyword}\n\nУзнай свою: @tarot_oracle_bot`;
    
    if (tg.openTelegramLink) {
        tg.openTelegramLink(`https://t.me/share/url?url=&text=${encodeURIComponent(text)}`);
    } else {
        // Фолбэк для веба
        navigator.clipboard.writeText(text).then(() => {
            alert('Текст скопирован! Отправьте другу ✨');
        });
    }
}

// ========== YOUTUBE ==========
function openYouTube() {
    tg.openLink('https://youtube.com/@yourchannel');
}

// ========== ИНИЦИАЛИЗАЦИЯ ==========
function init() {
    updateDailyButton();
    startTimer();
    showScreen('menu');
    
    // Анимируем звёздный фон
    createStars();
    
    console.log('🔮 Таро Оракул готов к работе');
    console.log('📅 Дневной расклад:', canDoDailyReading() ? 'доступен' : 'заблокирован');
}

// ========== ЗВЁЗДНЫЙ ФОН ==========
function createStars() {
    const starsContainer = document.querySelector('.stars');
    if (!starsContainer) return;
    
    for (let i = 0; i < 100; i++) {
        const star = document.createElement('div');
        star.className = 'star';
        star.style.left = Math.random() * 100 + '%';
        star.style.top = Math.random() * 100 + '%';
        star.style.animationDelay = Math.random() * 3 + 's';
        star.style.animationDuration = (Math.random() * 2 + 1) + 's';
        starsContainer.appendChild(star);
    }
}

// ========== ЗАПУСК ==========
document.addEventListener('DOMContentLoaded', init);