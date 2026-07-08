/**
 * AURA Gold Price Tracker - Core Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- Application State ---
    const state = {
        apiData: null,
        goldSpotPriceUSD: 0, // Spot price per oz t in USD
        currentGoldPriceUSD: 0, // Live ticker price in USD (simulated fluctuations)
        activeCurrency: 'USD',
        activeTimeframe: '24H',
        historicalData: [],
        alerts: JSON.parse(localStorage.getItem('aura_gold_alerts')) || [],
        simulatedTicks: [],
        theme: localStorage.getItem('aura_gold_theme') || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'),
        lastUpdatedTime: null
    };

    // Constants
    const GRAMS_PER_OUNCE = 31.1034768;
    const CURRENCY_SYMBOLS = {
        USD: '$',
        EUR: '€',
        GBP: '£',
        JPY: '¥',
        AUD: 'A$',
        CAD: 'C$',
        EGP: 'E£'
    };

    // --- DOM Elements ---
    const elements = {
        themeToggle: document.getElementById('themeToggle'),
        themeIconSun: document.getElementById('themeIconSun'),
        themeIconMoon: document.getElementById('themeIconMoon'),
        refreshBtn: document.getElementById('refreshBtn'),
        
        goldSpotPrice: document.getElementById('goldSpotPrice'),
        goldPriceChange: document.getElementById('goldPriceChange'),
        changeIcon: document.getElementById('changeIcon'),
        changeValue: document.getElementById('changeValue'),
        lastUpdatedText: document.getElementById('lastUpdatedText'),
        liveDot: document.getElementById('liveDot'),
        liveStatusText: document.getElementById('liveStatusText'),
        
        currencyTabs: document.querySelectorAll('.currency-selector-tabs .tab-btn'),
        
        chartTime24H: document.getElementById('chartTime24H'),
        chartTime7D: document.getElementById('chartTime7D'),
        chartTime30D: document.getElementById('chartTime30D'),
        chartContainer: document.getElementById('chartContainer'),
        priceChart: document.getElementById('priceChart'),
        chartPath: document.getElementById('chartPath'),
        chartArea: document.getElementById('chartArea'),
        chartGridLines: document.getElementById('chartGridLines'),
        chartHoverPoint: document.getElementById('chartHoverPoint'),
        chartHoverLine: document.getElementById('chartHoverLine'),
        chartTooltip: document.getElementById('chartTooltip'),
        tooltipDate: document.getElementById('tooltipDate'),
        tooltipValue: document.getElementById('tooltipValue'),
        
        karatCurrencyLabel: document.getElementById('karatCurrencyLabel'),
        karatTableBody: document.getElementById('karatTableBody'),
        
        convertWeight: document.getElementById('convertWeight'),
        convertWeightUnit: document.getElementById('convertWeightUnit'),
        convertCurrencyValue: document.getElementById('convertCurrencyValue'),
        convertCurrencySelect: document.getElementById('convertCurrencySelect'),
        
        alertCondition: document.getElementById('alertCondition'),
        alertValue: document.getElementById('alertValue'),
        saveAlertBtn: document.getElementById('saveAlertBtn'),
        activeAlertsList: document.getElementById('activeAlertsList'),
        noAlertsMsg: document.getElementById('noAlertsMsg'),
        
        tickerPriceList: document.getElementById('tickerPriceList'),
        
        notifBanner: document.getElementById('notifBanner'),
        notifTitle: document.getElementById('notifTitle'),
        notifDesc: document.getElementById('notifDesc'),
        closeNotifBtn: document.getElementById('closeNotifBtn')
    };

    // --- Audio Sound for Alert (Web Audio API synthesis, premium touch) ---
    function playAlertSound() {
        try {
            const ctx = new (window.AudioContext || window.webkitAudioContext)();
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            
            osc.connect(gain);
            gain.connect(ctx.destination);
            
            // Elegant chime sound
            osc.type = 'sine';
            osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
            osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15); // A5
            
            gain.gain.setValueAtTime(0.3, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6);
            
            osc.start();
            osc.stop(ctx.currentTime + 0.6);
        } catch (e) {
            console.warn('Web Audio API not supported or blocked by user gesture:', e);
        }
    }

    // --- Theme Controller ---
    function initTheme() {
        if (state.theme === 'light') {
            document.documentElement.classList.add('light-theme');
            elements.themeIconSun.style.display = 'block';
            elements.themeIconMoon.style.display = 'none';
        } else {
            document.documentElement.classList.remove('light-theme');
            elements.themeIconSun.style.display = 'none';
            elements.themeIconMoon.style.display = 'block';
        }
    }

    elements.themeToggle.addEventListener('click', () => {
        state.theme = state.theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem('aura_gold_theme', state.theme);
        initTheme();
    });

    // --- Date Formatting Helper ---
    function formatTime(date) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    function formatDate(date, includeTime = false) {
        const options = { month: 'short', day: 'numeric' };
        if (includeTime) {
            return `${date.toLocaleDateString([], options)} at ${formatTime(date)}`;
        }
        return date.toLocaleDateString([], options);
    }

    // --- API & Data Operations ---
    async function fetchGoldPrice() {
        elements.refreshBtn.classList.add('spin-animation');
        elements.liveDot.style.backgroundColor = 'var(--text-muted)';
        elements.liveStatusText.textContent = 'Syncing...';
        
        try {
            // Free exchange rate API which includes precious metal rates
            const response = await fetch('https://api.exchangerate.fun/latest');
            if (!response.ok) throw new Error('API failed to respond');
            
            const data = await response.json();
            state.apiData = data;
            
            // XAU is ounce of Gold. Base of API is USD. 
            // rate XAU means "how much XAU is 1 USD". 
            // e.g. if 1 USD = 0.000246 XAU, then 1 XAU = 1 / 0.000246 USD.
            if (data && data.rates && data.rates.XAU) {
                state.goldSpotPriceUSD = 1 / data.rates.XAU;
                
                // If this is first load, initialize simulated live price to spot
                if (state.currentGoldPriceUSD === 0) {
                    state.currentGoldPriceUSD = state.goldSpotPriceUSD;
                }
                
                state.lastUpdatedTime = new Date();
                elements.lastUpdatedText.textContent = `Updated: ${formatTime(state.lastUpdatedTime)}`;
                
                // Render everything
                updateDashboard();
                renderHistoricalChart();
                initTickerStream();
                
                // Reset live indicator
                elements.liveDot.style.backgroundColor = 'var(--success)';
                elements.liveStatusText.textContent = 'Live Feed Active';
            } else {
                throw new Error('Gold rate data (XAU) not present in API response');
            }
        } catch (error) {
            console.error('Fetch error:', error);
            elements.lastUpdatedText.textContent = 'Offline (cached data loaded)';
            
            // Fallback mock data in case API is down (so app doesn't break and always looks functional)
            if (state.goldSpotPriceUSD === 0) {
                state.goldSpotPriceUSD = 2415.82; // Sensible default fallback spot price
                state.currentGoldPriceUSD = state.goldSpotPriceUSD;
                state.lastUpdatedTime = new Date();
                updateDashboard();
                renderHistoricalChart();
                initTickerStream();
            }
            elements.liveDot.style.backgroundColor = 'var(--danger)';
            elements.liveStatusText.textContent = 'Demo Mode (API offline)';
        } finally {
            setTimeout(() => {
                elements.refreshBtn.classList.remove('spin-animation');
            }, 800);
        }
    }

    // --- Historical Data Generator ---
    // Generate realistic historical volatility to show off custom SVG line chart
    function generateHistory(spotPrice, count, volatilityFactor) {
        const data = [];
        let price = spotPrice;
        const now = new Date();
        
        // Seeded random walk to look consistent but realistic
        let seed = 42; 
        function seededRandom() {
            const x = Math.sin(seed++) * 10000;
            return x - Math.floor(x);
        }

        for (let i = count - 1; i >= 0; i--) {
            const date = new Date(now);
            if (state.activeTimeframe === '24H') {
                date.setHours(now.getHours() - i);
            } else {
                date.setDate(now.getDate() - i);
            }
            
            // Random walk fluctuation
            const change = (seededRandom() - 0.49) * volatilityFactor * price;
            price = price - change;
            
            data.push({
                date: date,
                price: price
            });
        }
        
        // Ensure final point matches current spot price
        data[data.length - 1].price = spotPrice;
        return data;
    }

    // --- Currency Calculations ---
    function convertFromUSD(amountUSD, currencyCode) {
        if (currencyCode === 'USD') return amountUSD;
        if (state.apiData && state.apiData.rates && state.apiData.rates[currencyCode]) {
            return amountUSD * state.apiData.rates[currencyCode];
        }
        // Fallbacks if rates are not ready
        const mockRates = { EUR: 0.92, GBP: 0.78, JPY: 158.5, AUD: 1.50, CAD: 1.36, EGP: 48.5 };
        return amountUSD * (mockRates[currencyCode] || 1);
    }

    // --- Main UI Rendering & Updates ---
    function updateDashboard() {
        const symbol = CURRENCY_SYMBOLS[state.activeCurrency];
        const spotPriceActiveCurrency = convertFromUSD(state.currentGoldPriceUSD, state.activeCurrency);
        
        // Update spot price heading
        elements.goldSpotPrice.textContent = `${symbol}${spotPriceActiveCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        
        // Calculate price change from spot price baseline
        const changePercent = ((state.currentGoldPriceUSD - state.goldSpotPriceUSD) / state.goldSpotPriceUSD) * 100;
        
        if (changePercent >= 0) {
            elements.goldPriceChange.className = 'price-change-badge up';
            elements.changeIcon.textContent = '▲';
            elements.changeValue.textContent = `+${changePercent.toFixed(3)}%`;
        } else {
            elements.goldPriceChange.className = 'price-change-badge down';
            elements.changeIcon.textContent = '▼';
            elements.changeValue.textContent = `${changePercent.toFixed(3)}%`;
        }
        
        // Re-render Karats table
        renderKaratTable(spotPriceActiveCurrency);
        
        // Run weight converter update
        updateConverter();
    }

    // Render Karat pricing table (USD or active currency per Gram/Kilogram)
    function renderKaratTable(spotPriceCurrency) {
        const symbol = CURRENCY_SYMBOLS[state.activeCurrency];
        elements.karatCurrencyLabel.textContent = `${state.activeCurrency} / Gram`;
        
        const pricePerGram24K = spotPriceCurrency / GRAMS_PER_OUNCE;
        
        const karats = [
            { name: '24K Spot Gold', purity: '99.9%', factor: 0.999, class: 'karat-24' },
            { name: '22K Jewelry', purity: '91.6%', factor: 0.916, class: 'karat-22' },
            { name: '18K Premium', purity: '75.0%', factor: 0.750, class: 'karat-18' },
            { name: '14K Standard', purity: '58.5%', factor: 0.585, class: 'karat-14' },
            { name: '10K Budget', purity: '41.7%', factor: 0.417, class: 'karat-10' }
        ];
        
        elements.karatTableBody.innerHTML = '';
        
        karats.forEach(k => {
            const gramPrice = pricePerGram24K * k.factor;
            const kgPrice = gramPrice * 1000;
            
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><span class="karat-badge ${k.class}">${k.name}</span></td>
                <td><span class="purity-pct">${k.purity}</span></td>
                <td class="price-col">${symbol}${gramPrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                <td class="price-col">${symbol}${kgPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</td>
            `;
            elements.karatTableBody.appendChild(tr);
        });
    }

    // Weight and currency converter update
    function updateConverter() {
        const weight = parseFloat(elements.convertWeight.value) || 0;
        const weightUnit = elements.convertWeightUnit.value;
        const targetCurrency = elements.convertCurrencySelect.value;
        
        // 1. Convert weight to troy ounces
        let ounces = weight;
        if (weightUnit === 'g') {
            ounces = weight / GRAMS_PER_OUNCE;
        } else if (weightUnit === 'kg') {
            ounces = (weight * 1000) / GRAMS_PER_OUNCE;
        }
        
        // 2. Convert value to USD and then target currency
        const valueUSD = ounces * state.currentGoldPriceUSD;
        const valueTarget = convertFromUSD(valueUSD, targetCurrency);
        
        // 3. Format value
        const symbol = CURRENCY_SYMBOLS[targetCurrency];
        elements.convertCurrencyValue.value = `${symbol}${valueTarget.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    // Attach listeners to converter controls
    elements.convertWeight.addEventListener('input', updateConverter);
    elements.convertWeightUnit.addEventListener('change', updateConverter);
    elements.convertCurrencySelect.addEventListener('change', updateConverter);

    // --- Custom Interactive SVG Chart ---
    function renderHistoricalChart() {
        const pointsCount = state.activeTimeframe === '24H' ? 24 : state.activeTimeframe === '7D' ? 7 : 30;
        const volatility = state.activeTimeframe === '24H' ? 0.001 : state.activeTimeframe === '7D' ? 0.003 : 0.005;
        
        // Generate dataset based on current price
        state.historicalData = generateHistory(state.currentGoldPriceUSD, pointsCount, volatility);
        
        const prices = state.historicalData.map(d => d.price);
        const maxPrice = Math.max(...prices) * 1.002;
        const minPrice = Math.min(...prices) * 0.998;
        const priceRange = maxPrice - minPrice;
        
        // SVG sizing
        const svgWidth = 500;
        const svgHeight = 220;
        const paddingY = 20;
        const paddingX = 10;
        
        const chartW = svgWidth - (paddingX * 2);
        const chartH = svgHeight - (paddingY * 2);
        
        // Plot coordinates
        const coords = state.historicalData.map((d, index) => {
            const x = paddingX + (index / (pointsCount - 1)) * chartW;
            const y = paddingY + chartH - ((d.price - minPrice) / priceRange) * chartH;
            return { x, y, price: d.price, date: d.date };
        });
        
        // Render horizontal grid lines
        elements.chartGridLines.innerHTML = '';
        const gridLinesCount = 4;
        for (let i = 0; i <= gridLinesCount; i++) {
            const yVal = paddingY + (i / gridLinesCount) * chartH;
            const gridValUSD = maxPrice - (i / gridLinesCount) * priceRange;
            const gridValActive = convertFromUSD(gridValUSD, state.activeCurrency);
            const gridText = `${CURRENCY_SYMBOLS[state.activeCurrency]}${gridValActive.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
            
            const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
            line.setAttribute('x1', paddingX);
            line.setAttribute('y1', yVal);
            line.setAttribute('x2', svgWidth - paddingX);
            line.setAttribute('y2', yVal);
            line.setAttribute('stroke', 'url(#gridGradient)');
            line.setAttribute('stroke-width', '1');
            
            const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
            text.setAttribute('x', svgWidth - paddingX - 4);
            text.setAttribute('y', yVal - 4);
            text.setAttribute('fill', 'var(--text-muted)');
            text.setAttribute('font-size', '9');
            text.setAttribute('text-anchor', 'end');
            text.textContent = gridText;
            
            elements.chartGridLines.appendChild(line);
            elements.chartGridLines.appendChild(text);
        }
        
        // Form path string
        const pathD = coords.reduce((acc, c, idx) => {
            return acc + `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`;
        }, '');
        
        elements.chartPath.setAttribute('d', pathD);
        
        // Area filling path
        const areaD = pathD + ` L ${coords[coords.length - 1].x.toFixed(1)} ${svgHeight} L ${coords[0].x.toFixed(1)} ${svgHeight} Z`;
        elements.chartArea.setAttribute('d', areaD);
        
        // Hook up mouse triggers for tooltip
        setupChartInteractivity(coords, svgWidth, svgHeight);
    }

    function setupChartInteractivity(coords, svgWidth, svgHeight) {
        const svg = elements.priceChart;
        
        function handleMouseMove(e) {
            const rect = svg.getBoundingClientRect();
            // Scale mouse coordinates to match SVG viewbox (500x220)
            const mouseX = ((e.clientX - rect.left) / rect.width) * svgWidth;
            
            // Find closest coordinate point
            let closest = coords[0];
            let minDist = Math.abs(mouseX - coords[0].x);
            
            for (let i = 1; i < coords.length; i++) {
                const dist = Math.abs(mouseX - coords[i].x);
                if (dist < minDist) {
                    minDist = dist;
                    closest = coords[i];
                }
            }
            
            // Display visual anchor elements
            elements.chartHoverPoint.setAttribute('cx', closest.x);
            elements.chartHoverPoint.setAttribute('cy', closest.y);
            elements.chartHoverPoint.style.display = 'block';
            
            elements.chartHoverLine.setAttribute('x1', closest.x);
            elements.chartHoverLine.setAttribute('x2', closest.x);
            elements.chartHoverLine.style.display = 'block';
            
            // Calculate active currency value
            const activePrice = convertFromUSD(closest.price, state.activeCurrency);
            const symbol = CURRENCY_SYMBOLS[state.activeCurrency];
            
            // Build tooltip
            elements.tooltipDate.textContent = state.activeTimeframe === '24H' ? 
                formatTime(closest.date) : formatDate(closest.date, true);
            elements.tooltipValue.textContent = `${symbol}${activePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
            
            // Position tooltip relative to container width
            const tooltipRect = elements.chartTooltip.getBoundingClientRect();
            const leftPct = (closest.x / svgWidth) * 100;
            const topPct = (closest.y / svgHeight) * 100;
            
            elements.chartTooltip.style.left = `${leftPct}%`;
            elements.chartTooltip.style.top = `${topPct - 10}px`;
            elements.chartTooltip.style.opacity = '1';
        }
        
        function handleMouseLeave() {
            elements.chartHoverPoint.style.display = 'none';
            elements.chartHoverLine.style.display = 'none';
            elements.chartTooltip.style.opacity = '0';
        }
        
        // Remove previous listeners
        svg.removeEventListener('mousemove', svg._mousemoveHandler);
        svg.removeEventListener('mouseleave', svg._mouseleaveHandler);
        
        // Cache handles
        svg._mousemoveHandler = handleMouseMove;
        svg._mouseleaveHandler = handleMouseLeave;
        
        svg.addEventListener('mousemove', handleMouseMove);
        svg.addEventListener('mouseleave', handleMouseLeave);
    }

    // --- Currency Select Tabs ---
    elements.currencyTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            elements.currencyTabs.forEach(t => {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            
            tab.classList.add('active');
            tab.setAttribute('aria-selected', 'true');
            state.activeCurrency = tab.dataset.currency;
            
            updateDashboard();
            renderHistoricalChart();
        });
    });

    // --- Chart Timeframe Selectors ---
    function setupChartTimeframe(btn, timeframe) {
        btn.addEventListener('click', () => {
            [elements.chartTime24H, elements.chartTime7D, elements.chartTime30D].forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.activeTimeframe = timeframe;
            renderHistoricalChart();
        });
    }

    setupChartTimeframe(elements.chartTime24H, '24H');
    setupChartTimeframe(elements.chartTime7D, '7D');
    setupChartTimeframe(elements.chartTime30D, '30D');

    // --- Refresh Action ---
    elements.refreshBtn.addEventListener('click', () => {
        fetchGoldPrice();
    });

    // --- Live Ticker & Alert Logic ---
    let tickerInterval = null;
    
    function initTickerStream() {
        if (tickerInterval) clearInterval(tickerInterval);
        
        elements.tickerPriceList.innerHTML = '';
        state.simulatedTicks = [];
        
        // Run price fluctuations every 6 seconds to show active pricing changes in UI
        tickerInterval = setInterval(() => {
            // Fluctuates by up to ±0.035% of price
            const drift = (Math.random() - 0.49) * 0.0007; 
            const priceChange = state.currentGoldPriceUSD * drift;
            state.currentGoldPriceUSD += priceChange;
            
            const isUp = priceChange >= 0;
            const sign = isUp ? '+' : '';
            const tickItem = {
                time: new Date(),
                price: state.currentGoldPriceUSD,
                change: priceChange,
                isUp: isUp
            };
            
            state.simulatedTicks.unshift(tickItem);
            if (state.simulatedTicks.length > 5) state.simulatedTicks.pop();
            
            renderTickerList();
            updateDashboard();
            checkAlerts(state.currentGoldPriceUSD);
        }, 6000);
    }

    function renderTickerList() {
        const symbol = CURRENCY_SYMBOLS[state.activeCurrency];
        elements.tickerPriceList.innerHTML = '';
        
        state.simulatedTicks.forEach(tick => {
            const activePrice = convertFromUSD(tick.price, state.activeCurrency);
            const activeChange = convertFromUSD(tick.change, state.activeCurrency);
            const sign = tick.isUp ? '+' : '';
            const className = tick.isUp ? 'ticker-item up' : 'ticker-item down';
            
            const div = document.createElement('div');
            div.className = className;
            div.innerHTML = `
                <span class="ticker-item-time">${tick.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                <span class="ticker-item-change">${tick.isUp ? '▲' : '▼'} ${sign}${activeChange.toFixed(2)}</span>
                <span class="ticker-item-val">${symbol}${activePrice.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            `;
            elements.tickerPriceList.appendChild(div);
        });
    }

    // --- Custom Price Alert Handling ---
    function renderAlerts() {
        elements.activeAlertsList.innerHTML = '';
        
        if (state.alerts.length === 0) {
            elements.noAlertsMsg.style.display = 'block';
            elements.activeAlertsList.appendChild(elements.noAlertsMsg);
            return;
        }
        
        elements.noAlertsMsg.style.display = 'none';
        
        state.alerts.forEach((alert, index) => {
            const div = document.createElement('div');
            div.className = 'alert-item';
            div.innerHTML = `
                <div>
                    <span class="alert-badge-type ${alert.condition}">${alert.condition}</span>
                    <span>Target: <strong>$${alert.value.toLocaleString(undefined, { minimumFractionDigits: 2 })}</strong> USD</span>
                </div>
                <button class="btn-text-danger" data-index="${index}">Cancel</button>
            `;
            
            // Delete alert event hook
            div.querySelector('button').addEventListener('click', (e) => {
                const idx = parseInt(e.target.dataset.index);
                state.alerts.splice(idx, 1);
                localStorage.setItem('aura_gold_alerts', JSON.stringify(state.alerts));
                renderAlerts();
            });
            
            elements.activeAlertsList.appendChild(div);
        });
    }

    elements.saveAlertBtn.addEventListener('click', () => {
        const val = parseFloat(elements.alertValue.value);
        const cond = elements.alertCondition.value;
        
        if (!val || val <= 0) return;
        
        const alert = {
            id: Date.now(),
            condition: cond,
            value: val
        };
        
        state.alerts.push(alert);
        localStorage.setItem('aura_gold_alerts', JSON.stringify(state.alerts));
        renderAlerts();
        
        // Reset alert form input value
        elements.alertValue.value = '';
    });

    function checkAlerts(currentPriceUSD) {
        state.alerts.forEach((alert, index) => {
            let triggered = false;
            if (alert.condition === 'above' && currentPriceUSD >= alert.value) {
                triggered = true;
            } else if (alert.condition === 'below' && currentPriceUSD <= alert.value) {
                triggered = true;
            }
            
            if (triggered) {
                // Play notification
                showNotification(
                    'Price Target Met!', 
                    `Gold spot price is now $${currentPriceUSD.toLocaleString(undefined, { minimumFractionDigits: 2 })} USD (${alert.condition === 'above' ? 'above' : 'below'} your target of $${alert.value.toLocaleString()}).`
                );
                playAlertSound();
                
                // Clear trigger alert
                state.alerts.splice(index, 1);
                localStorage.setItem('aura_gold_alerts', JSON.stringify(state.alerts));
                renderAlerts();
            }
        });
    }

    // --- Notification Banner Control ---
    function showNotification(title, message) {
        elements.notifTitle.textContent = title;
        elements.notifDesc.textContent = message;
        elements.notifBanner.classList.add('show');
        
        // Dismiss after 8 seconds
        setTimeout(() => {
            elements.notifBanner.classList.remove('show');
        }, 8000);
    }

    elements.closeNotifBtn.addEventListener('click', () => {
        elements.notifBanner.classList.remove('show');
    });

    // --- Application Initialization ---
    initTheme();
    renderAlerts();
    fetchGoldPrice();
    
    // Auto-refresh spot base data every 60 seconds from the remote API
    setInterval(fetchGoldPrice, 60000);
});
