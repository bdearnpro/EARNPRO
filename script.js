// ==========================================
// FIREBASE REALTIME DATABASE CONFIGURATION
// ==========================================
const firebaseConfig = {
    apiKey: "AIzaSyDqG0TFBK-0ZM5IjTwU4VC39esnCDsShI0",
    authDomain: "trounament-d8110.firebaseapp.com",
    databaseURL: "https://trounament-d8110-default-rtdb.firebaseio.com",
    projectId: "trounament-d8110",
    storageBucket: "trounament-d8110.firebasestorage.app",
    messagingSenderId: "882962094817",
    appId: "1:882962094817:web:111ac2630cc2a4199db5a0",
    measurementId: "G-FB2ZY0MLFG"
};

// Initialize Firebase App
firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// App Global States
let currentAuthMode = 'login';
let currentUser = null;
let liveInterval = null;
let fakeTxInterval = null;

// NEW SECURITY RULES LOCK BY USER REQ
const ADMIN_USER = "admin";
const ADMIN_PASS = "BDN2026YT";

// Document Ready Auto Hooks
document.addEventListener("DOMContentLoaded", () => {
    loadLeaderboard();
});

function switchAuth(mode) {
    currentAuthMode = mode;
    document.getElementById('auth-btn').innerText = mode === 'login' ? 'Login' : 'Register';
    document.getElementById('tab-login-btn').className = mode === 'login' ? 'active-tab-btn' : '';
    document.getElementById('tab-reg-btn').className = mode === 'register' ? 'active-tab-btn' : '';
}

// Firebase Cloud Auth & Data Sync Architecture
function handleAuth() {
    let u = document.getElementById('username').value.trim();
    let p = document.getElementById('password').value.trim();

    if(!u || !p) return alert("Please enter all credentials");

    // Admin secure lock bypass
    if (u === ADMIN_USER && p === ADMIN_PASS) {
        currentUser = { username: 'admin', role: 'admin' };
        document.getElementById('auth-page').classList.add('hidden');
        document.getElementById('admin-panel').classList.remove('hidden');
        switchAdminTab('dash'); 
        return;
    }

    if (currentAuthMode === 'register') {
        db.ref('users/' + u).once('value', snapshot => {
            if (snapshot.exists()) return alert("User configuration already exists!");
            
            // Push new member scheme directly to cloud database
            db.ref('users/' + u).set({ username: u, password: p, balance: 0 })
            .then(() => {
                alert("Registration Successful!");
                switchAuth('login');
            });
        });
    } else {
        db.ref('users/' + u).once('value', snapshot => {
            let user = snapshot.val();
            if (!user || user.password !== p) return alert("Wrong credentials");
            
            currentUser = user;
            document.getElementById('auth-page').classList.add('hidden');
            document.getElementById('main-app').classList.remove('hidden');
            switchTab('home', document.querySelector('.bottom-nav .nav-item'));
            
            // Setup Live Listeners
            syncUserData();
            startLiveTimerLoop();
            triggerNoticeModal();
            startFakeTransactions();
        });
    }
}

// Live sync state from server
function syncUserData() {
    db.ref('users/' + currentUser.username).on('value', snapshot => {
        currentUser = snapshot.val();
        if(currentUser) {
            document.getElementById('user-balance').innerText = currentUser.balance;
            document.getElementById('user-display-name').innerText = currentUser.username;
            renderMarketBots();
            renderMyBots();
        }
    });
}

function switchTab(tabName, element) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.add('hidden'));
    document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
    document.getElementById(`tab-${tabName}`).classList.remove('hidden');
    if(element) element.classList.add('active');

    if(tabName === 'profile') loadProfileData();
    if(tabName === 'leaderboard') loadLeaderboard();
    if(tabName === 'home' && currentUser) syncUserData();
}

function switchAdminTab(adminTabName) {
    document.querySelectorAll('.admin-tab-content').forEach(content => content.classList.add('hidden'));
    document.querySelectorAll('.admin-nav-btn').forEach(btn => btn.classList.remove('active-admin-btn'));
    document.getElementById(`admin-tab-${adminTabName}`).classList.remove('hidden');
    document.getElementById(`admin-btn-${adminTabName}`).classList.add('active-admin-btn');
    loadAdminData();
}

function toggleWalletView(viewType) {
    let depSec = document.getElementById('section-deposit');
    let witSec = document.getElementById('section-withdraw');
    if(viewType === 'deposit') {
        depSec.classList.remove('hidden'); witSec.classList.add('hidden');
    } else {
        witSec.classList.remove('hidden'); depSec.classList.add('hidden');
    }
}

function logout() {
    if(currentUser && currentUser.username !== 'admin') {
        db.ref('users/' + currentUser.username).off();
    }
    clearInterval(liveInterval);
    clearInterval(fakeTxInterval);
    currentUser = null;
    document.getElementById('main-app').classList.add('hidden');
    document.getElementById('admin-panel').classList.add('hidden');
    document.getElementById('auth-page').classList.remove('hidden');
    document.getElementById('username').value = '';
    document.getElementById('password').value = '';
}

// --- CLOUD SYSTEM POPUP NOTICE ---
function triggerNoticeModal() {
    db.ref('sysNotice').on('value', snapshot => {
        let currentNotice = snapshot.val();
        if(currentNotice) {
            document.getElementById('notice-text-content').innerText = currentNotice;
            document.getElementById('notice-modal').classList.remove('hidden');
        }
    });
}
function closeNotice() { document.getElementById('notice-modal').classList.add('hidden'); }
function pushNotice() {
    let text = document.getElementById('admin-notice-input').value.trim();
    if(!text) return alert("Notice cannot be empty");
    db.ref('sysNotice').set(text).then(() => {
        alert("System Public Notice updated!");
        document.getElementById('admin-notice-input').value = '';
    });
}

// --- FAKE TRANSACTION MATRIX ENGINE ---
function startFakeTransactions() {
    const container = document.getElementById('fake-transaction-list');
    if(!container) return;
    container.innerHTML = '';

    const methods = ['bKash', 'Nagad'];
    const prefixes = ['017', '019', '018', '015', '016', '013', '014'];
    const amounts = [550, 620, 750, 880, 1200, 1500, 2000, 2500, 3200, 4500, 5000];
    
    function generateRandomTrxID() {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < 10; i++) result += chars.charAt(Math.floor(Math.random() * chars.length));
        return result;
    }

    function createSingleFakeTx() {
        const randomMethod = methods[Math.floor(Math.random() * methods.length)];
        const randomPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        const randomNumber = randomPrefix + '******' + Math.floor(10 + Math.random() * 90);
        const randomAmount = amounts[Math.floor(Math.random() * amounts.length)];
        const randomTrx = randomMethod.substring(0,2).toUpperCase() + generateRandomTrxID().substring(2);
        const methodClass = randomMethod === 'bKash' ? 'bkash-bg' : 'nagad-bg';

        const txCardHtml = `
            <div class="fake-proof-card animate__animated animate__fadeInDown">
                <div class="left">
                    <span class="method ${methodClass}">${randomMethod}</span>
                    <span class="num">নম্বর: ${randomNumber}</span>
                    <span class="trx">TrxID: ${randomTrx}</span>
                </div>
                <div class="right">
                    <span class="amt">+ ৳ ${randomAmount}</span>
                    <span class="status">Success</span>
                    <span class="time">Just Now</span>
                </div>
            </div>
        `;
        container.insertAdjacentHTML('afterbegin', txCardHtml);
        if (container.children.length > 3) container.removeChild(container.lastChild);
    }
    createSingleFakeTx();
    setTimeout(createSingleFakeTx, 1500);
    clearInterval(fakeTxInterval);
    fakeTxInterval = setInterval(createSingleFakeTx, 4000);
}

// --- CLOUD DEPOSIT & WITHDRAW MATRIX ---
function depositRequest() {
    let amt = parseFloat(document.getElementById('deposit-amount').value);
    let txid = document.getElementById('deposit-txid').value.trim();

    if (!amt || amt < 100) return alert("Minimum deposit amount is 100 TK");
    if (!txid) return alert("Please enter bKash TrxID");

    let depId = Date.now();
    db.ref('deposits/' + depId).set({
        id: depId, username: currentUser.username, amount: amt, txid: txid, status: 'pending'
    }).then(() => {
        alert("bKash Deposit submitted! View status below in history.");
        document.getElementById('deposit-amount').value = '';
        document.getElementById('deposit-txid').value = '';
        loadProfileData();
    });
}

function withdrawRequest() {
    let amt = parseFloat(document.getElementById('withdraw-amount').value);
    let phone = document.getElementById('withdraw-phone').value.trim();

    if (!amt || amt < 500) return alert("সর্বনিম্ন উইথড্র ৫০০ টাকা!");
    if (!phone) return alert("বিকাশ পার্সোনাল নাম্বার দিন!");
    
    if ((currentUser.balance - amt) < 50) return alert("অ্যাকাউন্টে সর্বদা কমপক্ষে ৫০ টাকা ব্যালেন্স থাকতে হবে!");

    let fee = parseFloat((amt * 0.02).toFixed(2));
    let netPayable = parseFloat((amt - fee).toFixed(2));

    // Instant cloud deduction
    let updatedBal = parseFloat((currentUser.balance - amt).toFixed(2));
    
    db.ref('users/' + currentUser.username + '/balance').set(updatedBal).then(() => {
        let witId = Date.now();
        db.ref('withdraws/' + witId).set({
            id: witId, username: currentUser.username, reqAmount: amt, netPayable: netPayable, phone: phone, status: 'pending'
        }).then(() => {
            alert("উইথড্র রিকোয়েস্ট সফলভাবে পাঠানো হয়েছে!");
            document.getElementById('withdraw-amount').value = '';
            document.getElementById('withdraw-phone').value = '';
            loadProfileData();
        });
    });
}

function loadProfileData() {
    document.getElementById('profile-name').innerText = currentUser.username;
    document.getElementById('profile-balance').innerText = currentUser.balance;

    // Cloud fetching history loops
    db.ref('deposits').once('value', snapshot => {
        let depHistoryBody = document.getElementById('user-deposit-history');
        depHistoryBody.innerHTML = '';
        let count = 0;
        snapshot.forEach(child => {
            let d = child.val();
            if(d.username === currentUser.username) {
                count++;
                depHistoryBody.insertAdjacentHTML('afterbegin', `<tr><td>${d.amount} TK</td><td>${d.txid}</td><td class="status-${d.status}">${d.status.toUpperCase()}</td></tr>`);
            }
        });
        if(count === 0) depHistoryBody.innerHTML = '<tr><td colspan="3">No records</td></tr>';
    });

    db.ref('withdraws').once('value', snapshot => {
        let witHistoryBody = document.getElementById('user-withdraw-history');
        witHistoryBody.innerHTML = '';
        let count = 0;
        snapshot.forEach(child => {
            let w = child.val();
            if(w.username === currentUser.username) {
                count++;
                witHistoryBody.insertAdjacentHTML('afterbegin', `<tr><td>${w.reqAmount} TK</td><td>${w.netPayable} TK</td><td class="status-${w.status}">${w.status.toUpperCase()}</td></tr>`);
            }
        });
        if(count === 0) witHistoryBody.innerHTML = '<tr><td colspan="3">No records</td></tr>';
    });
}

// --- BOT CORE CLOUD LOGIC WITH HARD RULES ---
function renderMarketBots() {
    db.ref('bots').once('value', snapshot => {
        let market = document.getElementById('bot-market');
        market.innerHTML = '';
        if(!snapshot.exists()) { market.innerHTML = '<p>No bots in market.</p>'; return; }

        snapshot.forEach(child => {
            let bot = child.val();
            market.innerHTML += `
                <div class="bot-card">
                    <h4>🤖 ${bot.name}</h4>
                    <p style="margin:4px 0; font-size:12px; color:#94a3b8;">Duration: ${bot.days} Days</p>
                    <p style="margin:4px 0; font-size:12px;">Price: <b>${bot.price} TK</b> | Profit: <b style="color:#10b981;">+${bot.profit} TK</b></p>
                    <button class="btn-glow" onclick="buyBot('${child.key}')">Purchase Bot</button>
                </div>
            `;
        });
    });
}

function buyBot(botKey) {
    db.ref('bots/' + botKey).once('value', snapshot => {
        let bot = snapshot.val();
        
        db.ref('globalPurchases').once('value', gSnap => {
            let myActiveBotsCount = 0;
            let duplicateRunning = false;

            gSnap.forEach(child => {
                let p = child.val();
                if(p.username === currentUser.username && p.status !== "completed") {
                    myActiveBotsCount++;
                    if(p.botName === bot.name) duplicateRunning = true;
                }
            });

            if (myActiveBotsCount >= 2) return alert("❌ আপনি একসাথে সর্বোচ্চ ২টি একটিভ বট রাখতে পারবেন!");
            if (duplicateRunning) return alert("❌ এই বটটি আপনার অলরেডি चालू আছে!");

            let confirmPurchase = confirm(`আপনি কি নিশ্চিত ভাবে ${bot.name} বটটি ${bot.price} টাকা দিয়ে চালু করতে চান?`);
            if(!confirmPurchase) return;

            if (currentUser.balance < bot.price) return alert("পর্যাপ্ত ব্যালেন্স নেই! দয়া করে ডিপোজিট করুন।");

            // Deduct from wallet and setup Cloud Chain Queue
            let newBal = parseFloat((currentUser.balance - bot.price).toFixed(2));
            db.ref('users/' + currentUser.username + '/balance').set(newBal).then(() => {
                let pId = Date.now();
                let endTime = Date.now() + (bot.days * 24 * 60 * 60 * 1000);

                db.ref('globalPurchases/' + pId).set({
                    id: pId, username: currentUser.username, botName: bot.name,
                    price: bot.price, profitAmount: bot.profit, endTime: endTime, status: "running"
                }).then(() => {
                    alert("🎉 " + bot.name + " সফলভাবে চালু করা হয়েছে!");
                });
            });
        });
    });
}

function startLiveTimerLoop() {
    liveInterval = setInterval(() => {
        if(!currentUser || currentUser.username === 'admin') return;
        // Natural flowing check triggered locally but updates cloud chains
        triggerCloudBotsEvaluation();
    }, 1000);
}

function triggerCloudBotsEvaluation() {
    db.ref('globalPurchases').once('value', snapshot => {
        let myBotsContainer = document.getElementById('my-bots');
        if(!myBotsContainer) return;
        
        myBotsContainer.innerHTML = '';
        let count = 0;

        snapshot.forEach(child => {
            let p = child.val();
            if(p.username !== currentUser.username) return;
            count++;

            let now = Date.now();
            let timeLeft = p.endTime - now;

            let cardHtml = `<div class="bot-card" style="border-left:4px solid #3b82f6;">
                <h5 style="margin:0; font-size:13px; color:#60a5fa;">${p.botName}</h5>`;

            if (p.status === "running") {
                if (timeLeft > 0) {
                    let days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
                    let hours = Math.floor((timeLeft / (1000 * 60 * 60)) % 24);
                    let minutes = Math.floor((timeLeft / (1000 * 60)) % 60);
                    let seconds = Math.floor((timeLeft / 1000) % 60);
                    cardHtml += `<p style="margin:4px 0; font-size:11px;">Status: <span style="color:#f59e0b;">Running Cycle</span></p>
                                 <p style="margin:0; font-size:12px;">Timer: <span class="countdown-text">${days}d ${hours}h ${minutes}m ${seconds}s</span></p>`;
                } else {
                    // Real-Time P2P Cloud Matchmaking Engine
                    let matchFound = false;
                    snapshot.forEach(innerChild => {
                        let o = innerChild.val();
                        if(o.price === p.price && o.username !== p.username && o.id > p.id) {
                            matchFound = true;
                        }
                    });

                    if (matchFound) {
                        db.ref('globalPurchases/' + child.key + '/status').set("claimable");
                    } else {
                        // Extension rule
                        let extendedTime = Date.now() + (2 * 24 * 60 * 60 * 1000);
                        db.ref('globalPurchases/' + child.key + '/endTime').set(extendedTime);
                    }
                }
            } else if (p.status === "claimable") {
                cardHtml += `<p style="margin:4px 0; font-size:11px;">Status: <span style="color:#10b981;">Cycle Ready!</span></p>
                             <button style="padding:5px; font-size:11px; background:#10b981;" onclick="claimProfit('${child.key}')">Claim ${p.profitAmount} TK</button>`;
            } else {
                cardHtml += `<p style="margin:4px 0; font-size:11px;">Status: <span style="color:#64748b;">Completed</span></p>
                             <p style="margin:0; font-size:11px; color:#10b981;">Claimed: +${p.profitAmount} TK</p>`;
            }
            cardHtml += `</div>`;
            myBotsContainer.innerHTML += cardHtml;
        });

        if(count === 0) myBotsContainer.innerHTML = '<p style="color:#64748b; font-size:12px;">You do not have any active bots currently.</p>';
    });
}

function claimProfit(purchaseKey) {
    db.ref('globalPurchases/' + purchaseKey).once('value', snapshot => {
        let purchase = snapshot.val();
        if (purchase && purchase.status === 'claimable') {
            let freshBalance = parseFloat((currentUser.balance + purchase.profitAmount).toFixed(2));
            
            db.ref('users/' + currentUser.username + '/balance').set(freshBalance).then(() => {
                db.ref('globalPurchases/' + purchaseKey + '/status').set("completed").then(() => {
                    alert("আপনার প্রফিট ব্যালেন্সে যুক্ত হয়েছে!");
                });
            });
        }
    });
}

// --- 50 MEMBERS PRE-RENDERED SMART LEADERBOARD ---
function loadLeaderboard() {
    let listContainer = document.getElementById('leaderboardList');
    if (!listContainer) return;

    const topThree = [
        { name: "Md. Rafiqul Islam", phone: "01734******", baseEarn: 5420, baseRef: 48 },
        { name: "Al Amin Hossain", phone: "01952******", baseEarn: 4850, baseRef: 35 },
        { name: "Sumaiya Akter", phone: "01811******", baseEarn: 4120, baseRef: 29 }
    ];

    const fakeNames = [
        "Tariqul Islam", "Nayeem Ahmed", "Farhana Yeasmin", "Sajid Khan", "Arifur Rahman", 
        "Mst. Rokeya Begum", "Jahid Hasan", "Sabbir Hossain", "Anika Tabassum", "Roni Mia",
        "Abir Hasan", "Nusrat Jahan", "Md. Shakil", "Mehedi Hasan", "Tamanna Akter",
        "Asif Iqbal", "Riyad Ahmed", "Sadia Afrin", "Imran Khan", "Liza Akter",
        "Hasan Ali", "Rubel Hossain", "Jannatul Ferdous", "Kamal Hossain", "Sultana Razia",
        "Mahmudul Hasan", "Fahim Faisal", "Sonia Afrin", "Tanvir Ahmed", "Mitu Khatun",
        "Sujon Ahmed", "Pavel Rahman", "Nadia Islam", "Rashedul Islam", "Keya Akter",
        "Zubair Ahmed", "Habibur Rahman", "Mim Akter", "Sainul Islam", "Fatema Tuj Johra",
        "Emon Hossain", "Bappi Das", "Aysha Siddika", "Rakibul Islam", "Lima Khatun",
        "Biplob Hossain", "Munni Akter"
    ];

    const prefixes = ['017', '019', '018', '015', '016', '013', '014'];
    let fullList = [];

    topThree.forEach(u => fullList.push({ name: u.name, phone: u.phone, earn: u.baseEarn, ref: u.baseRef }));

    fakeNames.forEach((name, i) => {
        let randomPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
        let randomPhone = randomPrefix + "******" + Math.floor(10 + Math.random() * 90);
        let estimatedEarn = Math.floor(3800 - (i * 60) - (Math.random() * 40));
        let estimatedRef = Math.floor(26 - (i * 0.4) - (Math.random() * 2));

        if (estimatedEarn < 350) estimatedEarn = Math.floor(300 + (Math.random() * 100));
        if (estimatedRef < 1) estimatedRef = Math.floor(1 + (Math.random() * 3));

        fullList.push({ name: name, phone: randomPhone, earn: estimatedEarn, ref: estimatedRef });
    });

    let restOfUsers = fullList.slice(3).sort((a, b) => b.earn - a.earn);
    let finalLeaderboard = fullList.slice(0, 3).concat(restOfUsers);

    listContainer.innerHTML = ''; 
    finalLeaderboard.forEach((u, index) => {
        let rank = index + 1;
        let rankClass = '';
        let rankIconOrNum = rank;
        let titleTag = 'সিলভার মেম্বার';

        if (rank === 1) {
            rankClass = 'rank-1'; rankIconOrNum = '<i class="fas fa-crown"></i>'; titleTag = '킹 মেম্বার';
        } else if (rank === 2) {
            rankClass = 'rank-2'; titleTag = 'প্রো elite';
        } else if (rank === 3) {
            rankClass = 'rank-3'; titleTag = 'এলিট মেম্বার';
        } else if (rank <= 10) {
            titleTag = 'গোল্ড মেম্বার';
        } else if (rank <= 25) {
            titleTag = 'প্লাটিনাম মেম্বার';
        }

        listContainer.innerHTML += `
            <div class="leaderboard-row ${rankClass} animate__animated animate__fadeInUp" style="animation-delay: ${Math.min(index * 0.01, 0.5)}s;">
                <div class="rank-info">
                    <div class="rank-number">${rankIconOrNum}</div>
                    <div class="user-details">
                        <span class="user-name">${u.name}</span>
                        <span class="user-phone">${u.phone} <span style="color: #64748b; font-size: 9px; font-weight:normal;">(${titleTag})</span></span>
                    </div>
                </div>
                <div class="earn-info">
                    <span class="earn-amount">৳ ${u.earn.toLocaleString('bn-BD')}.০০</span>
                    <div class="ref-count">রেফার: ${u.ref} জন</div>
                </div>
            </div>`;
    });
}

// --- ADMIN RECONFIGURED CLOUD DASHBOARD ---
function loadAdminData() {
    // 1. Systems Live Statistics
    db.ref('users').once('value', snapshot => {
        let totalUserBalance = 0;
        let userCount = 0;
        let tbody = document.getElementById('user-list-admin');
        tbody.innerHTML = '';

        snapshot.forEach(child => {
            let u = child.val();
            totalUserBalance += (u.balance || 0);
            userCount++;
            tbody.innerHTML += `<tr><td>${u.username}</td><td>${u.balance} TK</td></tr>`;
        });

        document.getElementById('stat-total-balance').innerText = totalUserBalance.toFixed(2);
    });

    db.ref('deposits').once('value', snapshot => {
        let totalDeposited = 0;
        let depBody = document.getElementById('admin-deposit-list');
        depBody.innerHTML = '';
        let pendingCount = 0;

        snapshot.forEach(child => {
            let d = child.val();
            if(d.status === 'accepted') totalDeposited += d.amount;
            if(d.status === 'pending') {
                pendingCount++;
                depBody.innerHTML += `
                    <tr>
                        <td>${d.username}</td><td>${d.amount} TK</td><td><small style="color:#2dd4bf;">${d.txid}</small></td>
                        <td>
                            <button class="btn-approve" onclick="manageDeposit('${child.key}', 'accept')">Approve</button>
                            <button class="btn-reject" onclick="manageDeposit('${child.key}', 'reject')">Reject</button>
                        </td>
                    </tr>`;
            }
        });
        if(pendingCount === 0) depBody.innerHTML = '<tr><td colspan="4">No pending deposits.</td></tr>';
        document.getElementById('stat-total-deposited').innerText = totalDeposited.toFixed(2);
        calculateAdminNetCash();
    });

    db.ref('withdraws').once('value', snapshot => {
        let totalWithdrawn = 0;
        let witBody = document.getElementById('admin-withdraw-list');
        witBody.innerHTML = '';
        let pendingCount = 0;

        snapshot.forEach(child => {
            let w = child.val();
            if(w.status === 'accepted') totalWithdrawn += w.reqAmount;
            if(w.status === 'pending') {
                pendingCount++;
                witBody.innerHTML += `
                    <tr>
                        <td>${w.username}</td><td>${w.reqAmount} TK</td><td style="color:#10b981; font-weight:bold;">${w.netPayable} TK</td><td>${w.phone}</td>
                        <td>
                            <button class="btn-approve" onclick="manageWithdraw('${child.key}', 'accept')">Send</button>
                            <button class="btn-reject" onclick="manageWithdraw('${child.key}', 'reject')">Reject</button>
                        </td>
                    </tr>`;
            }
        });
        if(pendingCount === 0) witBody.innerHTML = '<tr><td colspan="5">No pending withdraws.</td></tr>';
        document.getElementById('stat-total-withdrawn').innerText = totalWithdrawn.toFixed(2);
        calculateAdminNetCash();
    });

    // Load configurations of bots
    db.ref('bots').once('value', snapshot => {
        let botsTableBody = document.getElementById('admin-bots-list');
        botsTableBody.innerHTML = '';
        if(!snapshot.exists()) botsTableBody.innerHTML = '<tr><td colspan="4">No bots configured yet</td></tr>';
        snapshot.forEach(child => {
            let b = child.val();
            botsTableBody.innerHTML += `<tr><td><b>🤖 ${b.name}</b></td><td>${b.price} TK</td><td>${b.profit} TK</td><td>${b.days} Days</td></tr>`;
        });
    });
}

function calculateAdminNetCash() {
    setTimeout(() => {
        let dep = parseFloat(document.getElementById('stat-total-deposited').innerText) || 0;
        let wit = parseFloat(document.getElementById('stat-total-withdrawn').innerText) || 0;
        document.getElementById('stat-admin-cash').innerText = (dep - wit).toFixed(2);
    }, 300);
}

function manageDeposit(depKey, action) {
    db.ref('deposits/' + depKey).once('value', snapshot => {
        let req = snapshot.val();
        if(req) {
            let statusValue = action === 'accept' ? 'accepted' : 'rejected';
            db.ref('deposits/' + depKey + '/status').set(statusValue).then(() => {
                if(action === 'accept') {
                    db.ref('users/' + req.username + '/balance').once('value', balSnap => {
                        let currentBal = balSnap.val() || 0;
                        db.ref('users/' + req.username + '/balance').set(parseFloat((currentBal + req.amount).toFixed(2)));
                    });
                }
                alert("Deposit Responded!");
                loadAdminData();
            });
        }
    });
}

function manageWithdraw(witKey, action) {
    db.ref('withdraws/' + witKey).once('value', snapshot => {
        let req = snapshot.val();
        if(req) {
            let statusValue = action === 'accept' ? 'accepted' : 'rejected';
            db.ref('withdraws/' + witKey + '/status').set(statusValue).then(() => {
                if(action === 'reject') {
                    // Refund if admin rejects
                    db.ref('users/' + req.username + '/balance').once('value', balSnap => {
                        let currentBal = balSnap.val() || 0;
                        db.ref('users/' + req.username + '/balance').set(parseFloat((currentBal + req.reqAmount).toFixed(2)));
                    });
                }
                alert("Withdraw Responded!");
                loadAdminData();
            });
        }
    });
}

function createBot() {
    let name = document.getElementById('bot-name').value.trim();
    let price = parseFloat(document.getElementById('bot-price').value);
    let profit = parseFloat(document.getElementById('bot-profit').value);
    let days = parseInt(document.getElementById('bot-days').value);

    if(!name || !price || !profit || !days) return alert("All fields required");

    let bId = Date.now();
    db.ref('bots/' + bId).set({ name, price, profit, days }).then(() => {
        alert("Bot published successfully in Live Cloud Market!");
        loadAdminData();
        document.getElementById('bot-name').value = '';
        document.getElementById('bot-price').value = '';
        document.getElementById('bot-profit').value = '';
        document.getElementById('bot-days').value = '';
    });
}