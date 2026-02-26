const firebaseConfig = {
    apiKey: "AIzaSyB8UrwXIp93jEXA8VbMV_ShvyzkXHn--G4",
    authDomain: "newdb-f4e3a.firebaseapp.com",
    databaseURL: "https://newdb-f4e3a-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "newdb-f4e3a",
    storageBucket: "newdb-f4e3a.firebasestorage.app",
    messagingSenderId: "1098805742007",
    appId: "1:1098805742007:web:1c93e6306ab791533dc032"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

const deptMap = { 
    "Electrical Engineering": "dept-electrical", 
    "Electronics Engineering": "dept-electronics", 
    "Computer Engineering": "dept-computer" 
};

let markedDates = [];
let lastKnownPostCount = -1; 

// 1. REAL-TIME CALENDAR LISTENER
database.ref('Calendar').on('value', (snapshot) => {
    const list = document.getElementById('upcoming-events-list');
    list.innerHTML = '';
    markedDates = [];
    const data = snapshot.val();
    
    if (data) {
        let eventsArray = Object.keys(data).map(key => ({ ...data[key], key }));
        eventsArray.sort((a, b) => {
            const dayA = parseInt(a.date.match(/\d+/)[0]);
            const dayB = parseInt(b.date.match(/\d+/)[0]);
            return dayA - dayB;
        });

        eventsArray.forEach(item => {
            list.innerHTML += `<div style="border-left: 3px solid #03396c; padding-left: 8px; margin-bottom: 10px;">
                <p style="font-size: 0.85rem; margin: 0; font-weight: bold; color: #03396c;">${item.event}</p>
                <small style="color: #555;">${item.date} | ${item.time}</small>
            </div>`;
            const day = item.date.match(/\d+/);
            if (day) markedDates.push(parseInt(day[0]));
        });
    } else {
        list.innerHTML = '<p style="font-size: 0.8rem; color: #555;">No events scheduled.</p>';
    }
    generateCalendar();
});

// 2. REAL-TIME ANNOUNCEMENT TIMELINE LISTENER (UPDATED SORTING)
database.ref('Activity').on('value', (snapshot) => {
    document.querySelectorAll('.announcement-list').forEach(el => { 
        el.innerHTML = ''; 
        if (el.interval) clearInterval(el.interval); 
    });

    const activityData = snapshot.val();
    if (activityData) {
        database.ref('Faculty').once('value', (facultySnap) => {
            const faculty = facultySnap.val();
            let allPosts = [];
            
            Object.keys(activityData).forEach(uKey => {
                const uPosts = activityData[uKey];
                const info = faculty[uKey];
                if (!info || info.department === "Admin") return;
                
                Object.keys(uPosts).forEach(pKey => {
                    allPosts.push({ 
                        ...uPosts[pKey], 
                        fullName: info.fullName, 
                        dept: info.department, 
                        pKey: pKey 
                    });
                });
            });

            if (lastKnownPostCount !== -1 && allPosts.length > lastKnownPostCount) {
                playNotification();
            }
            lastKnownPostCount = allPosts.length;

            // FIX: Sort by actual Date objects instead of Firebase keys
            allPosts.sort((a, b) => {
                const dateA = new Date(a.dateTime).getTime();
                const dateB = new Date(b.dateTime).getTime();
                return dateB - dateA; // Newest at the top
            });

            allPosts.forEach(post => {
                const col = document.getElementById(deptMap[post.dept]);
                if (!col) return;
                col.querySelector('.announcement-list').innerHTML += `
                    <div style="margin-bottom: 15px; border-bottom: 1px solid rgba(0,0,0,0.1); padding-bottom: 8px;">
                        <div style="display: flex; justify-content: space-between;">
                            <strong class="prof-name-text">${post.fullName}</strong>
                            <span style="font-size: 0.7rem; color: #777;">${post.dateTime}</span>
                        </div>
                        <p style="font-size: 0.9rem; margin: 5px 0;">${post.message}</p>
                    </div>`;
            });
            setTimeout(startAnimation, 1000);
        });
    }
});

// 3. REAL-TIME FACULTY STATUS LISTENER
database.ref('Faculty').on('value', (snapshot) => {
    const facultyData = snapshot.val();
    document.querySelectorAll('.status-list').forEach(el => el.innerHTML = '');
    
    if (facultyData) {
        Object.keys(facultyData).forEach(key => {
            const prof = facultyData[key];
            
            if (prof.department === "Admin" || !prof.status || prof.status.trim() === "") {
                return; 
            }
            
            const col = document.getElementById(deptMap[prof.department]);
            if (!col) return;

            let bClass = prof.status === 'Available' ? 'bg-available' : (prof.status === 'Unavailable' ? 'bg-unavailable' : 'bg-busy');
            
            col.querySelector('.status-list').innerHTML += `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
                    <span class="prof-name-text">${prof.fullName}</span>
                    <span class="status-badge ${bClass}">${prof.status.toUpperCase()}</span>
                </div>`;
        });
    }
});

// --- HELPER FUNCTIONS ---

function playNotification() {
    const sound = document.getElementById('notifier-sound');
    if (sound) {
        sound.currentTime = 0; 
        sound.play().catch(e => console.log("Sound play prevented."));
    }
}

function generateCalendar() {
    const calendarBody = document.getElementById('calendar-body');
    const currentYear = 2026; 
    const currentMonth = 1; // February
    const firstDay = new Date(currentYear, currentMonth, 1).getDay();
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    let date = 1; 
    calendarBody.innerHTML = "";
    
    for (let i = 0; i < 6; i++) {
        let row = document.createElement("tr");
        for (let j = 0; j < 7; j++) {
            let cell = document.createElement("td");
            if (i === 0 && j < firstDay) {
                cell.textContent = "";
            } else if (date > daysInMonth) {
                break;
            } else {
                cell.textContent = date;
                if (markedDates.includes(date)) {
                    cell.className = "has-event";
                }
                date++;
            }
            row.appendChild(cell);
        }
        calendarBody.appendChild(row);
        if (date > daysInMonth) break;
    }
}

function startAnimation() {
    document.querySelectorAll('.sliding-content').forEach(list => {
        const h = list.parentElement.clientHeight;
        if (list.scrollHeight > (h - 50)) {
            let pos = 50; 
            if (list.interval) clearInterval(list.interval);
            list.interval = setInterval(() => {
                pos--; 
                if (Math.abs(pos) > list.scrollHeight) pos = h;
                list.style.top = pos + "px";
            }, 50);
        }
    });
}

// Clock update
setInterval(() => {
    const now = new Date();
    const timeEl = document.getElementById('current-time');
    const dateEl = document.getElementById('current-date');
    if (timeEl) timeEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    if (dateEl) dateEl.textContent = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}, 1000);

generateCalendar();