/* script.js
   Semua fungsi UI & data untuk index, quiz, result, admin
   Termasuk: fitur hapus mata kuliah (delete course)
*/

const STORAGE_KEY = 'quizData_v1';

// helper id
function uid(prefix='id'){ return prefix + '_' + Math.random().toString(36).slice(2,9); }

// default sample (dipakai bila tidak ada data di localStorage)
const DEFAULT_DATA = {
  courses:[
    {
      id: 'c_introduction',
      name: 'Pengantar TI',
      questions:[
        {
          id: uid('q'),
          text: 'Apa singkatan dari TCP/IP?',
          choices:{A:'Transmission Control Protocol / Internet Protocol',B:'Total Control Protocol',C:'Transfer Control Program',D:'Terminal Control Process'},
          answer: 'A',
          explain: 'TCP/IP adalah seperangkat protokol komunikasi yang menjadi dasar internet.'
        },
        {
          id: uid('q'),
          text: 'Model OSI memiliki berapa lapisan?',
          choices:{A:'5',B:'6',C:'7',D:'8'},
          answer: 'C',
          explain: 'Model OSI terdiri dari 7 lapisan.'
        }
      ]
    }
  ]
};

// Data layer: load/save (LocalStorage primary, fallback to data.json, fallback to DEFAULT_DATA)
const DataStore = {
  async load(){
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw){
      try { return JSON.parse(raw); } catch(e){}
    }
    // try fetch data.json
    try{
      const res = await fetch('data.json');
      if(res.ok){
        const json = await res.json();
        this.save(json);
        return json;
      }
    }catch(e){
      // fetch may fail under file:// ; fallback to default
    }
    this.save(DEFAULT_DATA);
    return DEFAULT_DATA;
  },
  save(data){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
};

// UI module
const UI = (function(){
  let state = { data:null };

  // utilities to find course/question
  function findCourse(id){ return state.data.courses.find(c=>c.id===id) }
  function findQuestion(courseId,qid){ const c=findCourse(courseId); if(!c) return null; return c.questions.find(q=>q.id===qid) }

  // render list on index.html (and admin list)
  async function renderCoursesList(){
    if(!state.data) state.data = await DataStore.load();
    const publicContainer = document.getElementById('coursesList');
    const adminContainer = document.getElementById('adminCoursesList');

    if(publicContainer){
      publicContainer.innerHTML = '';
      state.data.courses.forEach(course=>{
        const div = document.createElement('div');
        div.className = 'course-item';
        div.innerHTML = `
          <div class="left">
            <div class="course-badge">${course.name.split(' ').map(s=>s[0]).slice(0,2).join('')}</div>
            <div>
              <div style="font-weight:600">${escapeHTML(course.name)}</div>
              <div class="small muted">${course.questions.length} soal</div>
            </div>
          </div>
          <div class="right">
            <a class="btn" data-course="${course.id}" href="quiz.html?course=${encodeURIComponent(course.id)}">Mulai</a>
            <button class="btn" data-admin-edit="${course.id}">Pilih</button>
          </div>
        `;
        publicContainer.appendChild(div);
      });

      publicContainer.querySelectorAll('[data-admin-edit]').forEach(btn=>{
        btn.addEventListener('click', (e)=>{
          const id = e.currentTarget.dataset.adminEdit;
          // If user is on index page, redirect to admin and select
          location.href = `admin.html?select=${encodeURIComponent(id)}`;
        });
      });
    }

    if(adminContainer){
      adminContainer.innerHTML = '';
      state.data.courses.forEach(course=>{
        const div = document.createElement('div');
        div.className = 'course-item';
        div.innerHTML = `
          <div class="left">
            <div class="course-badge">${course.name.split(' ').map(s=>s[0]).slice(0,2).join('')}</div>
            <div>
              <div style="font-weight:600">${escapeHTML(course.name)}</div>
              <div class="small muted">${course.questions.length} soal</div>
            </div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <a class="btn" href="edit.html?course=${encodeURIComponent(course.id)}">Tambah/Edit Soal</a>
            <button class="btn" data-delete-course="${course.id}">Hapus</button>
          </div>
        `;
        adminContainer.appendChild(div);
      });

      // attach delete course handlers
      adminContainer.querySelectorAll('[data-delete-course]').forEach(btn=>{
        btn.addEventListener('click', async (e)=>{
          const id = e.currentTarget.dataset.deleteCourse;
          if(!confirm('Yakin ingin menghapus mata kuliah ini beserta semua soalnya?')) return;
          // remove course
          state.data.courses = state.data.courses.filter(c=>c.id !== id);
          DataStore.save(state.data);
          renderCoursesList();
          // if current admin view had this selected course, clear right panel
          const current = document.getElementById('currentCourseName');
          if(current && current.innerText && current.innerText !== '—') {
            const selectedId = document.getElementById('openEditPage')?.dataset.course;
            if(selectedId === id) {
              document.getElementById('currentCourseName').innerText = '—';
              document.getElementById('questionsList').innerHTML = '';
              document.getElementById('openEditPage').style.display = 'none';
            }
          }
        });
      });
    }
  }

  // common theme toggles
  function initThemeToggles(){
    document.querySelectorAll('[id^="themeToggle"]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const root = document.documentElement;
        const cur = root.getAttribute('data-theme') || 'dark';
        if(cur==='dark'){
          root.style.setProperty('--bg','#fff');root.style.setProperty('--bg-alt','#f8f8f8');
          root.style.setProperty('--card','#fff');root.style.setProperty('--text','#0b0b0b');
          root.style.setProperty('--muted','#666');
          root.setAttribute('data-theme','light');
        } else {
          root.style.removeProperty('--bg');root.style.removeProperty('--bg-alt');
          root.style.removeProperty('--card');root.style.removeProperty('--text');
          root.style.removeProperty('--muted');
          root.setAttribute('data-theme','dark');
        }
      });
    });
  }

  // ESCAPE helper
  function escapeHTML(s){ return String(s).replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]) }

  /* INDEX page init */
  function initIndex(){
    initThemeToggles();
    // add course
    const addBtn = document.getElementById('addCourseBtn');
    if(addBtn){
      addBtn.addEventListener('click', async ()=>{
        const name = document.getElementById('newCourseName').value.trim();
        if(!name) return alert('Isi nama mata kuliah');
        const data = await DataStore.load();
        const c = { id: uid('c'), name, questions:[] };
        data.courses.push(c);
        DataStore.save(data);
        state.data = data;
        document.getElementById('newCourseName').value = '';
        renderCoursesList();
      });
    }
  }

  /* QUIZ page */
  async function initQuizPage(){
    initThemeToggles();
    const params = new URLSearchParams(location.search);
    const courseId = params.get('course');
    state.data = await DataStore.load();
    const course = findCourse(courseId);
    if(!course){
      document.getElementById('questionsContainer').innerHTML = '<p>Tidak menemukan mata kuliah</p>';
      return;
    }
    document.getElementById('quizTitle').innerText = `Kuis — ${course.name}`;
    document.getElementById('quizMeta').innerText = `${course.questions.length} soal`;
    // render all questions
    const qc = document.getElementById('questionsContainer');
    qc.innerHTML = '';
    course.questions.forEach((q, idx)=>{
      const qEl = document.createElement('div');
      qEl.className = 'question-card';
      qEl.innerHTML = `
        <div class="q-text"><strong>${idx+1}.</strong> ${escapeHTML(q.text)}</div>
        <div class="choices" data-qid="${q.id}"></div>
      `;
      const choicesEl = qEl.querySelector('.choices');
      ['A','B','C','D'].forEach(key=>{
        const c = document.createElement('div');
        c.className = 'choice';
        c.tabIndex = 0;
        c.dataset.choice = key;
        c.innerHTML = `<span class="label">${key}</span><span class="text">${escapeHTML(q.choices[key])}</span>`;
        // click handler
        c.addEventListener('click', ()=>{
          // deselect siblings
          choicesEl.querySelectorAll('.choice').forEach(ch=>ch.classList.remove('selected'));
          c.classList.add('selected');
          // store selected in DOM attribute for later reading
          choicesEl.dataset.selected = key;
        });
        // keyboard accessibility (Enter/Space)
        c.addEventListener('keydown', (ev)=>{
          if(ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); c.click(); }
        });
        choicesEl.appendChild(c);
      });
      qc.appendChild(qEl);
    });

    // finish button
    document.getElementById('finishBtn').addEventListener('click', ()=>{
      // gather answers
      const answers = [];
      const choiceContainers = document.querySelectorAll('.choices');
      choiceContainers.forEach(container=>{
        const qid = container.dataset.qid;
        const sel = container.dataset.selected || null;
        answers.push({ qid, selected: sel });
      });
      // save to sessionStorage so result page can read
      sessionStorage.setItem('lastQuiz', JSON.stringify({ courseId, answers }));
      // open result page
      location.href = 'result.html';
    });
  }

  /* RESULT page */
  async function initResultPage(){
    initThemeToggles();
    state.data = await DataStore.load();
    const raw = sessionStorage.getItem('lastQuiz');
    if(!raw){ document.getElementById('resultCard').innerHTML = '<p>Tidak ada data hasil</p>'; return; }
    const { courseId, answers } = JSON.parse(raw);
    const course = findCourse(courseId);
    if(!course){ document.getElementById('resultCard').innerHTML = '<p>Course tidak ditemukan</p>'; return; }

    const resultsContainer = document.getElementById('detailedResults');
    resultsContainer.innerHTML = '';

    let correctCount = 0;
    // iterate by course.questions order
    course.questions.forEach((q, idx)=>{
      const ans = answers.find(a=>a.qid===q.id);
      const user = ans ? ans.selected : null;
      const correct = q.answer;
      const isCorrect = user === correct;
      if(isCorrect) correctCount++;
      const row = document.createElement('div');
      row.className = 'result-row ' + (isCorrect ? 'correct' : 'incorrect');
      row.innerHTML = `
        <div><strong>${idx+1}.</strong> ${escapeHTML(q.text)}</div>
        <div style="margin-top:8px">
          <div><small class="muted">Jawaban Anda:</small> ${user ? `<span class="small">${user}. ${escapeHTML(q.choices[user])}</span>` : '<em class="small muted">Belum memilih</em>'}</div>
          <div><small class="muted">Jawaban Benar:</small> <strong>${correct}. ${escapeHTML(q.choices[correct])}</strong></div>
          <div style="margin-top:8px;color:var(--muted)"><small>Penjelasan:</small><div>${escapeHTML(q.explain||'-')}</div></div>
        </div>
      `;
      resultsContainer.appendChild(row);
    });

    const summary = document.getElementById('resultSummary');
    summary.innerText = `Skor: ${correctCount} / ${course.questions.length}`;
  }

  /* ADMIN page */
  async function initAdminPage(){
    initThemeToggles();
    state.data = await DataStore.load();
    renderCoursesList();
    // wire add course
    document.getElementById('adminAddCourse').addEventListener('click', ()=>{
      const name = document.getElementById('adminNewCourseName').value.trim();
      if(!name) return alert('Isi nama mata kuliah');
      const newCourse = { id: uid('c'), name, questions:[] };
      state.data.courses.push(newCourse);
      DataStore.save(state.data);
      document.getElementById('adminNewCourseName').value='';
      renderCoursesList();
    });

    // by default select course from querystring if provided
    const params = new URLSearchParams(location.search);
    const preselect = params.get('select');
    if(preselect) selectCourseInAdmin(preselect);
    else if(state.data.courses.length) selectCourseInAdmin(state.data.courses[0].id);

    // add question form
    const form = document.getElementById('addQuestionForm');
    form.addEventListener('submit', (ev)=>{
      ev.preventDefault();
      const currentCourseId = document.getElementById('openEditPage').dataset.course;
      if(!currentCourseId) return alert('Pilih mata kuliah dulu');
      const q = {
        id: uid('q'),
        text: document.getElementById('q_text').value.trim(),
        choices:{
          A: document.getElementById('q_a').value.trim(),
          B: document.getElementById('q_b').value.trim(),
          C: document.getElementById('q_c').value.trim(),
          D: document.getElementById('q_d').value.trim()
        },
        answer: document.getElementById('q_answer').value,
        explain: document.getElementById('q_explain').value.trim()
      };
      if(!q.text) return alert('Pertanyaan kosong');
      const course = findCourse(currentCourseId);
      course.questions.push(q);
      DataStore.save(state.data);
      renderQuestionList(course.id);
      form.reset();
    });
  }

  // select course in admin: show name and questions, and prepare add-form hidden field
  function selectCourseInAdmin(courseId){
    const course = findCourse(courseId);
    if(!course) return;
    document.getElementById('currentCourseName').innerText = course.name;
    const openEditLink = document.getElementById('openEditPage');
    openEditLink.style.display = 'inline-block';
    openEditLink.href = `edit.html?course=${encodeURIComponent(courseId)}`; // passing course id
    openEditLink.dataset.course = courseId;
    document.getElementById('openEditPage').dataset.course = courseId;
    renderQuestionList(courseId);
  }

  // render question list with edit/delete buttons (admin)
  function renderQuestionList(courseId){
    const course = findCourse(courseId);
    const container = document.getElementById('questionsList');
    container.innerHTML = '';
    if(!course || !container) return;
    course.questions.forEach((q, idx)=>{
      const el = document.createElement('div');
      el.className = 'question-card';
      el.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div style="flex:1">
            <div style="font-weight:600">${idx+1}. ${escapeHTML(q.text)}</div>
            <div class="small muted">${q.choices.A} | ${q.choices.B} | ${q.choices.C} | ${q.choices.D}</div>
          </div>
          <div style="display:flex;gap:8px;margin-left:12px">
            <a class="btn" href="edit.html?course=${encodeURIComponent(courseId)}&qid=${encodeURIComponent(q.id)}">Edit</a>
            <button class="btn" data-delete="${q.id}">Hapus</button>
          </div>
        </div>
      `;
      container.appendChild(el);
    });

    // delete handlers
    container.querySelectorAll('[data-delete]').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        if(!confirm('Hapus soal ini?')) return;
        const qid = btn.dataset.delete;
        const c = findCourse(courseId);
        c.questions = c.questions.filter(x=>x.id !== qid);
        DataStore.save(state.data);
        renderQuestionList(courseId);
      });
    });
  }

  // expose methods
  return {
    renderCoursesList,
    initIndex,
    initQuizPage,
    initResultPage,
    initAdminPage,
    initThemeToggles,
    selectCourseInAdmin
  };

})();

// Expose UI globally for inlined use
window.UI = UI;
