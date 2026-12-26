/* ============================================================
   Milk Bag Project — playful little interactions
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  /* ---- Mobile nav toggle ---- */
  const navToggle = document.querySelector('.nav-toggle');
  const navLinks = document.querySelector('.nav-links');

  navToggle?.addEventListener('click', () => {
    const isOpen = navLinks.classList.toggle('open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });

  // Close menu after clicking a link
  document.querySelectorAll('.nav-links a').forEach(link => {
    link.addEventListener('click', () => {
      navLinks.classList.remove('open');
      navToggle?.setAttribute('aria-expanded', 'false');
    });
  });

  /* ---- Scroll reveal ---- */
  const revealEls = document.querySelectorAll('.reveal');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  revealEls.forEach(el => revealObserver.observe(el));

  /* ---- Pledge form ---- */
  const form = document.getElementById('pledgeForm');
  const success = document.getElementById('formSuccess');
  const resetBtn = document.getElementById('resetForm');
  const formDetails = document.getElementById('formDetails');
  const vibgyorFields = document.getElementById('vibgyorFields');
  const chooseNote = document.getElementById('chooseNote');
  const outsideNote = document.getElementById('outsideNote');
  const submitBtn = document.getElementById('submitBtn');
  if (submitBtn) submitBtn.dataset.label = submitBtn.textContent;
  const STORAGE_KEY = 'milkBagProject_submissions';
  const affRadios = form.querySelectorAll('input[name="affiliation"]');

  const getAffiliation = () => form.querySelector('input[name="affiliation"]:checked')?.value || '';

  const branchSelect = form.querySelector('#branch');
  const otherSchoolRow = document.getElementById('otherSchoolRow');
  const schoolNameInput = document.getElementById('schoolName');

  // Picking "Other" in the branch list reveals a box for the school's name.
  const syncOtherSchool = () => {
    const isVibgyor = getAffiliation() === 'Vibgyor High';
    const isOther = isVibgyor && branchSelect.value === 'Other';
    otherSchoolRow.hidden = !isOther;
    schoolNameInput.disabled = !isOther;
    if (!isOther) {
      schoolNameInput.value = '';
      schoolNameInput.style.borderColor = '';
    }
  };
  branchSelect.addEventListener('change', syncOtherSchool);

  // Everything stays locked until one of the two choices is made
  const syncFormState = () => {
    const aff = getAffiliation();
    const chosen = !!aff;
    const isVibgyor = aff === 'Vibgyor High';

    formDetails.hidden = !chosen;
    vibgyorFields.hidden = !isVibgyor;
    submitBtn.hidden = !chosen;
    chooseNote.hidden = chosen;
    outsideNote.hidden = !(chosen && !isVibgyor);

    form.querySelectorAll('input, select').forEach(field => {
      if (field.name === 'affiliation') return;
      if (field.id === 'schoolName') return; // handled by syncOtherSchool
      if (field.name === 'role' || field.id === 'className' || field.id === 'branch') {
        field.disabled = !isVibgyor;
      } else {
        field.disabled = !chosen;
      }
    });

    if (!isVibgyor) {
      form.querySelectorAll('input[name="role"]').forEach(r => (r.checked = false));
      form.querySelector('#className').value = '';
    }

    syncOtherSchool();
  };
  affRadios.forEach(r => r.addEventListener('change', syncFormState));
  syncFormState();

  // Read / write saved entries (stored in this browser only)
  const getEntries = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  };
  const saveEntry = (entry) => {
    const entries = getEntries();
    entries.push(entry);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  };

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();

    // A choice is required before submitting
    const aff = getAffiliation();
    if (!aff) {
      chooseNote.hidden = false;
      return;
    }
    const isVibgyor = aff === 'Vibgyor High';

    // Simple validation
    const name = form.querySelector('#name');
    let valid = true;

    if (!name.value.trim()) {
      name.style.borderColor = '#e47ca3';
      valid = false;
    } else {
      name.style.borderColor = '';
    }

    // Vibgyor students/staff must tell us their role, branch & class
    if (isVibgyor) {
      const role = form.querySelector('input[name="role"]:checked');
      const branch = form.querySelector('#branch');
      const className = form.querySelector('#className');
      const schoolName = form.querySelector('#schoolName');
      const radioRow = form.querySelector('.radio-row');

      radioRow.style.borderRadius = '12px';
      radioRow.style.outline = role ? '' : '2px solid #e47ca3';
      if (!role) valid = false;

      branch.style.borderColor = branch.value.trim() ? '' : '#e47ca3';
      if (!branch.value.trim()) valid = false;

      // "Other" needs the school's name typed in
      const needsSchool = branch.value === 'Other';
      const schoolOk = !needsSchool || schoolName.value.trim() !== '';
      schoolName.style.borderColor = schoolOk ? '' : '#e47ca3';
      if (!schoolOk) valid = false;

      className.style.borderColor = className.value.trim() ? '' : '#e47ca3';
      if (!className.value.trim()) valid = false;
    }

    // Exact number of bags is required
    const bags = form.querySelector('#bags');
    if (!bags.value || Number(bags.value) < 1) {
      bags.style.borderColor = '#e47ca3';
      valid = false;
    } else {
      bags.style.borderColor = '';
    }

    if (!valid) {
      name.focus();
      return;
    }

    // Save this entry (local backup + push to online database)
    const branchChoice = isVibgyor ? form.querySelector('#branch').value : '';
    const branchValue = branchChoice === 'Other'
      ? form.querySelector('#schoolName').value.trim()
      : branchChoice;

    const entry = {
      id: 'MBM-' + Date.now().toString(36).toUpperCase(),
      submittedAt: new Date().toLocaleString(),
      name: name.value.trim(),
      bags: Number(form.querySelector('#bags').value) || 0,
      affiliation: aff,
      role: isVibgyor ? (form.querySelector('input[name="role"]:checked')?.value || '') : '',
      branch: branchValue,
      className: isVibgyor ? form.querySelector('#className').value.trim() : '',
      pickupType: isVibgyor ? 'Class pickup (Vibgyor High)' : 'Others',
      instagram: '@milkpackproject'
    };
    saveEntry(entry);

    // Push to the online database. A normal background request is tried first
    // so the page never leaves. If the browser refuses it, we fall back to a
    // real page load, which no browser blocks.
    submitBtn.disabled = true;
    const btnLabel = submitBtn.dataset.label || submitBtn.textContent;
    submitBtn.textContent = 'Saving...';

    const dbResult = await submitToDatabase(entry);

    if (!dbResult.ok) {
      submitBtn.disabled = false;
      submitBtn.textContent = btnLabel;
      // Never pretend it saved when it didn't.
      alert('We could not reach the database. Please check your internet connection and tap Count Me In again.');
      return;
    }

    if (dbResult.method === 'fetch') {
      form.hidden = true;
      success.hidden = false;
      success.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    // Otherwise the page is already navigating to the database.
  });

  resetBtn?.addEventListener('click', () => {
    form.reset();
    success.hidden = true;
    form.hidden = false;
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = submitBtn.dataset.label || 'Count Me In \u{1F497}';
    }
    form.querySelector('.radio-row').style.outline = '';
    syncFormState();
    form.querySelector('#affVibgyor')?.focus();
  });

  // We just came back from the database after a successful save.
  // Show the "You're in!" box instead of the empty form.
  if (/[?&]saved=1\b/.test(location.search)) {
    form.hidden = true;
    success.hidden = false;
    try {
      history.replaceState(null, '', location.pathname + '#pledge');
    } catch (err) {}
    window.setTimeout(() => {
      success.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 250);
  }

  /* ---- Online database (Google Apps Script web app) ---- */
  // Paste your deployed Google Apps Script web app URL here.
  // Setup: see database.gs + DATABASE-SETUP.md in this folder.
  const DATABASE_URL = 'https://script.google.com/macros/s/AKfycbwyGxQlp68b5hH5OinlJ-hh8nnSRyPIVNUrlx8Ll_6G27L3UGMsJRXoiiOmk3TrJwU/exec';
  const VIEW_DATA_URL = 'https://docs.google.com/spreadsheets/d/1JPaLoN_qOqOqMe6PvLAObRix219dhitMQXxUs5N7vS4/edit#gid=752908358';

  const viewDataLink = document.getElementById('viewData');
  if (viewDataLink) {
    if (VIEW_DATA_URL && !VIEW_DATA_URL.startsWith('YOUR_')) {
      viewDataLink.href = VIEW_DATA_URL;
    } else {
      viewDataLink.style.display = 'none';
    }
  }

  // Submit entry to the online database.
  //
  // First choice: a normal background request. The database sends
  // Access-Control-Allow-Origin: *, so the reply can be read and we know for
  // certain whether the row was saved. The page never leaves, so the success
  // box can be shown in place.
  //
  // If a browser refuses that request, we fall back to a real page load, which
  // no browser blocks. The database saves the row and shows a confirmation
  // page with a link back. The submission id makes a double save impossible.
  const submitToDatabase = async (entry) => {
    if (!DATABASE_URL || DATABASE_URL.startsWith('YOUR_')) {
      // Database not configured yet - keep it local only
      return { ok: false, reason: 'not-configured' };
    }

    const params = new URLSearchParams();
    Object.keys(entry).forEach((k) => params.append(k, entry[k] ?? ''));
    params.append('_cb', Date.now()); // cache-bust
    params.append('json', '1');       // ask for a JSON reply we can read
    const url = DATABASE_URL + '?' + params.toString();

    try {
      const res = await fetch(url, { method: 'GET', cache: 'no-store', redirect: 'follow' });
      if (!res.ok) throw new Error('HTTP ' + res.status);

      // The database replies with JSON when it understands ?json=1.
      // Older versions reply with the confirmation page instead - that also
      // means the row was saved, so treat it as success.
      let data = null;
      try { data = await res.json(); } catch (err) { data = null; }

      if (!data || data.status === 'ok') return { ok: true, method: 'fetch' };
      throw new Error('Bad reply');
    } catch (err) {
      // Fall back to a guaranteed page load.
      try {
        const setHidden = (id, value) => {
          const el = document.getElementById(id);
          if (el) el.value = value ?? '';
        };
        setHidden('hidId', entry.id);
        setHidden('hidTime', entry.submittedAt);
        setHidden('hidPickup', entry.pickupType);
        setHidden('hidInstagram', entry.instagram);

        // A native submit would send the literal "Other" from the dropdown.
        // Send the real school name instead (or the chosen branch).
        const branchEl = form.querySelector('#branch');
        if (branchEl) branchEl.disabled = true;
        let branchHidden = document.getElementById('hidBranch');
        if (!branchHidden) {
          branchHidden = document.createElement('input');
          branchHidden.type = 'hidden';
          branchHidden.name = 'branch';
          branchHidden.id = 'hidBranch';
          form.appendChild(branchHidden);
        }
        branchHidden.value = entry.branch || '';

        form.setAttribute('action', DATABASE_URL);
        form.setAttribute('method', 'GET');
        form.submit();
        return { ok: true, method: 'navigation' };
      } catch (err2) {
        return { ok: false, reason: 'network-error' };
      }
    }
  };

  /* ---- Parallax on gallery images (landonorris-style) ---- */
  const parallaxItems = document.querySelectorAll('.gallery-item');
  if (parallaxItems.length) {
    let ticking = false;
    const updateParallax = () => {
      parallaxItems.forEach(item => {
        const rect = item.getBoundingClientRect();
        const center = rect.top + rect.height / 2 - window.innerHeight / 2;
        const offset = center * -0.06;
        item.style.setProperty('--py', offset.toFixed(1) + 'px');
      });
      ticking = false;
    };
    const onScroll = () => {
      if (!ticking) { requestAnimationFrame(updateParallax); ticking = true; }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateParallax();
  }

  /* ---- Swipe / tap cards ---- */
  const swipeStack = document.getElementById('swipeStack');
  const swipeHint = document.querySelector('.swipe-hint');
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (swipeHint) {
    swipeHint.textContent = isTouch ? 'Swipe right to see the next card →' : 'Tap a card to see the next →';
  }
  if (swipeStack) {
    const cards = Array.from(swipeStack.querySelectorAll('.swipe-card'));
    const advance = (card) => {
      card.style.transition = '';
      card.style.transform = 'translateX(120px) rotate(6deg)';
      card.style.opacity = '0.4';
      setTimeout(() => {
        card.style.transition = 'none';
        card.style.transform = '';
        card.style.opacity = '';
        swipeStack.appendChild(card);
        void swipeStack.offsetHeight;
        card.style.transition = '';
      }, 260);
    };
    cards.forEach(card => {
      let startX = 0;
      let dragging = false;
      let didDrag = false;
      const onDown = (e) => {
        if (card !== swipeStack.firstElementChild) return;
        dragging = true;
        didDrag = false;
        startX = e.clientX;
        card.style.transition = 'none';
        try { card.setPointerCapture(e.pointerId); } catch (err) {}
      };
      const onMove = (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 5) didDrag = true;
        const rot = dx * 0.08;
        card.style.transform = 'translateX(' + dx + 'px) rotate(' + rot + 'deg)';
        card.style.opacity = String(Math.max(0.55, 1 - Math.abs(dx) / 500));
      };
      const onUp = (e) => {
        if (!dragging) return;
        dragging = false;
        const dx = e.clientX - startX;
        card.style.transition = '';
        if (didDrag) {
          if (dx > 80) {
            card.style.transform = 'translateX(460px) rotate(18deg)';
            card.style.opacity = '0';
            setTimeout(() => {
              card.style.transition = 'none';
              card.style.transform = '';
              card.style.opacity = '';
              swipeStack.appendChild(card);
              void swipeStack.offsetHeight;
              card.style.transition = '';
            }, 300);
          } else {
            card.style.transform = '';
            card.style.opacity = '';
          }
        } else if (!isTouch) {
          // desktop: tap advances
          advance(card);
        }
      };
      card.addEventListener('pointerdown', onDown);
      card.addEventListener('pointermove', onMove);
      card.addEventListener('pointerup', onUp);
      card.addEventListener('pointercancel', onUp);
    });
  }

  /* ---- Footer year ---- */
  document.getElementById('year').textContent = new Date().getFullYear();
});
