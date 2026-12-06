/**
 * CivicShield AI — Interactive Frontend Controller
 * Features:
 * - Guided 4-Step Complaint Submission Wizard
 * - Real-time AI Category Suggestion with debouncing
 * - Multi-file Evidence Upload & Live Previews
 * - Duplicate Click / Form Re-submission Prevention
 * - JAO AI Bilingual Virtual Assistant Widget (English & Tamil)
 * - Responsive Admin/Officer Sidebar Drawer
 * - Auto-dismissing Alerts & Toast Notifications
 */

document.addEventListener('DOMContentLoaded', function() {
    initAlerts();
    initPortalSidebar();
    initGuidedWizard();
    initEvidenceUpload();
    initJaoAssistant();
    initNotificationPoller();
});

/* ==========================================================================
   1. Flash Alerts & Portal Sidebar
   ========================================================================== */
function initAlerts() {
    setTimeout(function() {
        const alerts = document.querySelectorAll('.alert-dismissible');
        alerts.forEach(function(alert) {
            try {
                const bsAlert = new bootstrap.Alert(alert);
                bsAlert.close();
            } catch (e) {}
        });
    }, 6500);
}

function initPortalSidebar() {
    const toggleBtn = document.getElementById('btnTogglePortalSidebar');
    const sidebar = document.getElementById('portalSidebar');
    const backdrop = document.getElementById('portalSidebarBackdrop');

    if (!sidebar) return;

    function closeSidebar() {
        sidebar.classList.remove('open');
        if (backdrop) backdrop.classList.remove('show');
    }

    if (toggleBtn) {
        toggleBtn.addEventListener('click', function() {
            sidebar.classList.toggle('open');
            if (backdrop) backdrop.classList.toggle('show');
        });
    }

    if (backdrop) {
        backdrop.addEventListener('click', closeSidebar);
    }
}

/* ==========================================================================
   2. Guided 4-Step Complaint Wizard
   ========================================================================== */
let currentStep = 1;
const totalSteps = 4;

function initGuidedWizard() {
    const wizardForm = document.getElementById('complaintWizardForm');
    if (!wizardForm) return;

    const btnNext = document.getElementById('btnWizardNext');
    const btnPrev = document.getElementById('btnWizardPrev');
    const btnSubmit = document.getElementById('btnWizardSubmit');

    if (btnNext) {
        btnNext.addEventListener('click', function() {
            if (validateCurrentStep(currentStep)) {
                if (currentStep < totalSteps) {
                    currentStep++;
                    updateWizardUI();
                    if (currentStep === 4) {
                        populateReviewStep();
                    }
                }
            }
        });
    }

    if (btnPrev) {
        btnPrev.addEventListener('click', function() {
            if (currentStep > 1) {
                currentStep--;
                updateWizardUI();
            }
        });
    }

    wizardForm.addEventListener('submit', function(e) {
        if (!validateCurrentStep(4)) {
            e.preventDefault();
            return false;
        }
        if (btnSubmit) {
            btnSubmit.disabled = true;
            btnSubmit.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Submitting Complaint...';
        }
    });

    initRealtimeCategoryClassification();
}

function updateWizardUI() {
    document.querySelectorAll('.wizard-pane').forEach(function(pane) {
        pane.classList.add('d-none');
    });

    const activePane = document.getElementById('wizardStep' + currentStep);
    if (activePane) {
        activePane.classList.remove('d-none');
    }

    for (let i = 1; i <= totalSteps; i++) {
        const stepCircle = document.getElementById('stepIndicator' + i);
        if (stepCircle) {
            stepCircle.classList.remove('active', 'completed');
            if (i === currentStep) {
                stepCircle.classList.add('active');
            } else if (i < currentStep) {
                stepCircle.classList.add('completed');
            }
        }
    }

    const btnPrev = document.getElementById('btnWizardPrev');
    const btnNext = document.getElementById('btnWizardNext');
    const btnSubmit = document.getElementById('btnWizardSubmit');

    if (btnPrev) btnPrev.style.display = currentStep > 1 ? 'inline-block' : 'none';
    if (btnNext) btnNext.style.display = currentStep < totalSteps ? 'inline-block' : 'none';
    if (btnSubmit) btnSubmit.style.display = currentStep === totalSteps ? 'inline-block' : 'none';

    window.scrollTo({ top: 100, behavior: 'smooth' });
}

function validateCurrentStep(step) {
    let isValid = true;
    const currentPane = document.getElementById('wizardStep' + step);
    if (!currentPane) return true;

    const inputs = currentPane.querySelectorAll('input[required], select[required], textarea[required]');
    inputs.forEach(function(input) {
        if (!input.value || !input.value.trim()) {
            input.classList.add('is-invalid');
            isValid = false;
        } else {
            input.classList.remove('is-invalid');
        }
    });

    if (step === 1) {
        const desc = document.getElementById('description');
        if (desc && desc.value.trim().length < 20) {
            desc.classList.add('is-invalid');
            isValid = false;
            showToast('Please describe the incident in at least 20 characters for proper investigation.', 'warning');
        }
    }

    if (step === 4) {
        const decl = document.getElementById('declaration');
        if (decl && !decl.checked) {
            decl.classList.add('is-invalid');
            isValid = false;
            showToast('You must confirm the truthfulness of the complaint before submission.', 'warning');
        }
    }

    return isValid;
}

function populateReviewStep() {
    const titleVal = document.getElementById('title') ? document.getElementById('title').value : '';
    const catVal = document.getElementById('crime_category') ? document.getElementById('crime_category').value : '';
    const dateVal = document.getElementById('incident_date') ? document.getElementById('incident_date').value : '';
    const descVal = document.getElementById('description') ? document.getElementById('description').value : '';
    const distVal = document.getElementById('district') ? document.getElementById('district').value : '';
    const locVal = document.getElementById('incident_location') ? document.getElementById('incident_location').value : '';
    const psVal = document.getElementById('police_station') ? document.getElementById('police_station').value : '';

    const reviewTitle = document.getElementById('reviewTitle');
    const reviewCategory = document.getElementById('reviewCategory');
    const reviewDate = document.getElementById('reviewDate');
    const reviewLocation = document.getElementById('reviewLocation');
    const reviewStation = document.getElementById('reviewStation');
    const reviewDescription = document.getElementById('reviewDescription');
    const reviewEvidenceCount = document.getElementById('reviewEvidenceCount');

    if (reviewTitle) reviewTitle.textContent = titleVal;
    if (reviewCategory) reviewCategory.textContent = catVal;
    if (reviewDate) reviewDate.textContent = dateVal ? dateVal.replace('T', ' ') : 'N/A';
    if (reviewLocation) reviewLocation.textContent = `${locVal}, ${distVal}`;
    if (reviewStation) reviewStation.textContent = psVal;
    if (reviewDescription) reviewDescription.textContent = descVal;

    const fileInput = document.getElementById('evidence_files');
    const count = fileInput && fileInput.files ? fileInput.files.length : 0;
    if (reviewEvidenceCount) reviewEvidenceCount.textContent = count > 0 ? `${count} file(s) attached` : 'None';
}

function jumpToWizardStep(stepNum) {
    if (stepNum >= 1 && stepNum <= totalSteps) {
        currentStep = stepNum;
        updateWizardUI();
        if (currentStep === 4) {
            populateReviewStep();
        }
    }
}

/* ==========================================================================
   3. AI Real-time Complaint Classification (Debounced)
   ========================================================================== */
function initRealtimeCategoryClassification() {
    const descInput = document.getElementById('description');
    const categorySelect = document.getElementById('crime_category');
    const suggestionBox = document.getElementById('aiSuggestionBox');
    const suggestionText = document.getElementById('aiSuggestionText');
    const btnApplySuggestion = document.getElementById('btnApplySuggestion');

    if (!descInput || !categorySelect || !suggestionBox) return;

    let debounceTimer = null;

    descInput.addEventListener('input', function() {
        const text = descInput.value.trim();
        clearTimeout(debounceTimer);

        if (text.length < 15) {
            suggestionBox.classList.add('d-none');
            return;
        }

        debounceTimer = setTimeout(function() {
            fetch('/api/ai/classify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRFToken': getCsrfToken()
                },
                body: JSON.stringify({ text: text })
            })
            .then(res => res.json())
            .then(data => {
                if (data.success && data.category && data.category !== 'Other') {
                    suggestionBox.classList.remove('d-none');
                    if (suggestionText) {
                        suggestionText.innerHTML = '';
                        const label = document.createElement('span');
                        label.textContent = 'Suggested Category: ';
                        const strong = document.createElement('strong');
                        strong.textContent = data.category;
                        const badge = document.createElement('span');
                        badge.className = 'badge-ml ms-2';
                        badge.textContent = `${data.confidence}% match`;
                        suggestionText.appendChild(label);
                        suggestionText.appendChild(strong);
                        suggestionText.appendChild(badge);
                    }
                    if (btnApplySuggestion) {
                        btnApplySuggestion.onclick = function() {
                            categorySelect.value = data.category;
                            suggestionBox.classList.add('d-none');
                            showToast(`Category set to ${data.category}`, 'info');
                        };
                    }
                } else {
                    suggestionBox.classList.add('d-none');
                }
            })
            .catch(() => {
                suggestionBox.classList.add('d-none');
            });
        }, 550);
    });
}

/* ==========================================================================
   4. Multi-File Evidence Upload with Live Preview
   ========================================================================== */
function initEvidenceUpload() {
    const dropzone = document.getElementById('uploadDropzone');
    const fileInput = document.getElementById('evidence_files');
    const previewGrid = document.getElementById('evidencePreviewGrid');

    if (!dropzone || !fileInput || !previewGrid) return;

    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('drag-over');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('drag-over');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('drag-over');
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            fileInput.files = e.dataTransfer.files;
            renderEvidencePreviews(fileInput.files);
        }
    });

    fileInput.addEventListener('change', () => {
        if (fileInput.files) {
            renderEvidencePreviews(fileInput.files);
        }
    });
}

function renderEvidencePreviews(files) {
    const previewGrid = document.getElementById('evidencePreviewGrid');
    if (!previewGrid) return;
    previewGrid.innerHTML = '';

    Array.from(files).forEach((file) => {
        const card = document.createElement('div');
        card.className = 'preview-card';

        const sizeKb = Math.round(file.size / 1024);
        const nameShort = file.name.length > 18 ? file.name.substring(0, 15) + '...' : file.name;

        const nameEl = document.createElement('div');
        nameEl.className = 'small text-truncate fw-medium';
        nameEl.title = file.name;
        nameEl.textContent = nameShort;

        const sizeEl = document.createElement('div');
        sizeEl.className = 'text-muted';
        sizeEl.style.fontSize = '0.75rem';
        sizeEl.textContent = `${sizeKb} KB`;

        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = function(e) {
                const img = document.createElement('img');
                img.src = e.target.result;
                img.alt = 'Preview';
                card.appendChild(img);
                card.appendChild(nameEl);
                card.appendChild(sizeEl);
            };
            reader.readAsDataURL(file);
        } else {
            const iconBox = document.createElement('div');
            iconBox.className = 'file-icon';
            iconBox.innerHTML = '<i class="fas fa-file-pdf text-danger"></i>';
            card.appendChild(iconBox);
            card.appendChild(nameEl);
            card.appendChild(sizeEl);
        }

        previewGrid.appendChild(card);
    });
}

/* ==========================================================================
   5. JAO AI Bilingual Virtual Assistant Widget (English & Tamil)
   ========================================================================== */
let currentJaoLang = 'en';
const JAO_STORAGE_KEY = 'civicshield_jao_session_history';

function initJaoAssistant() {
    const panel = document.getElementById('jaoChatPanel');
    if (!panel) return;

    const btnOpenList = document.querySelectorAll('.btn-open-assistant');
    const btnClose = document.getElementById('btnCloseJao');
    const btnMinimize = document.getElementById('btnMinimizeJao');
    const langBtnEn = document.getElementById('btnLangEn');
    const langBtnTa = document.getElementById('btnLangTa');
    const navLangButtons = document.querySelectorAll('.btn-nav-lang');
    const queryInput = document.getElementById('jaoQueryInput');
    const btnSend = document.getElementById('btnSendJaoQuery');
    const suggestionsContainer = document.getElementById('jaoSuggestions');

    btnOpenList.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            toggleJaoPanel(true);
        });
    });

    if (btnClose) btnClose.addEventListener('click', () => toggleJaoPanel(false));
    if (btnMinimize) btnMinimize.addEventListener('click', () => toggleJaoPanel(false));

    if (langBtnEn) langBtnEn.addEventListener('click', () => setJaoLanguage('en'));
    if (langBtnTa) langBtnTa.addEventListener('click', () => setJaoLanguage('ta'));

    navLangButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const lang = btn.getAttribute('data-lang') || 'en';
            setJaoLanguage(lang);
        });
    });

    if (suggestionsContainer) {
        suggestionsContainer.addEventListener('click', (e) => {
            const chip = e.target.closest('.jao-chip-btn');
            if (!chip) return;
            const q = chip.getAttribute('data-query') || chip.textContent;
            const chipLang = chip.getAttribute('data-lang');
            if (chipLang) {
                setJaoLanguage(chipLang);
            }
            submitJaoQuery(q);
        });
    }

    if (btnSend && queryInput) {
        btnSend.addEventListener('click', () => {
            submitJaoQuery(queryInput.value);
        });
        queryInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitJaoQuery(queryInput.value);
            }
        });
    }

    restoreJaoHistory();
    checkJaoServiceAvailability();
}

function toggleJaoPanel(open) {
    const panel = document.getElementById('jaoChatPanel');
    if (!panel) return;
    if (open) {
        panel.classList.add('open');
        panel.setAttribute('aria-hidden', 'false');
        const input = document.getElementById('jaoQueryInput');
        if (input) setTimeout(() => input.focus(), 180);
    } else {
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden', 'true');
    }
}

function setJaoLanguage(lang) {
    currentJaoLang = lang === 'ta' ? 'ta' : 'en';
    const btnEn = document.getElementById('btnLangEn');
    const btnTa = document.getElementById('btnLangTa');
    const queryInput = document.getElementById('jaoQueryInput');

    if (btnEn && btnTa) {
        btnEn.classList.toggle('active', currentJaoLang === 'en');
        btnTa.classList.toggle('active', currentJaoLang === 'ta');
    }

    document.querySelectorAll('.btn-nav-lang').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-lang') === currentJaoLang);
    });

    if (queryInput) {
        queryInput.placeholder = currentJaoLang === 'ta'
            ? 'உங்கள் கேள்வியை இங்கே கேளுங்கள்...'
            : 'Ask your question...';
    }
}

function checkJaoServiceAvailability() {
    const dot = document.getElementById('jaoOnlineDot');
    if (!dot || window.location.protocol === 'file:') return;

    fetch('/api/ai/suggested-questions?lang=en')
        .then(res => {
            if (!res.ok) throw new Error('Service unavailable');
            return res.json();
        })
        .then(data => {
            dot.classList.toggle('d-none', !data.success);
        })
        .catch(() => {
            dot.classList.add('d-none');
        });
}

function appendJaoMessage(role, payload, persist = true) {
    const msgContainer = document.getElementById('jaoMessages');
    const chatBody = document.getElementById('jaoChatBody');
    if (!msgContainer) return;

    const wrapper = document.createElement('div');
    wrapper.className = 'jao-msg-row';

    if (role === 'user') {
        const bubble = document.createElement('div');
        bubble.className = 'jao-msg-user';
        bubble.textContent = payload.text || '';
        wrapper.appendChild(bubble);
    } else if (role === 'bot') {
        const card = document.createElement('div');
        card.className = 'jao-msg-bot';

        const header = document.createElement('div');
        header.className = 'd-flex align-items-center justify-content-between mb-1';
        const badge = document.createElement('span');
        badge.className = 'badge bg-indigo-light text-indigo';
        badge.style.fontSize = '0.68rem';
        badge.textContent = payload.category || 'JAO AI Guide';
        const tag = document.createElement('span');
        tag.className = 'text-muted';
        tag.style.fontSize = '0.68rem';
        tag.textContent = 'JAO AI';
        header.appendChild(badge);
        header.appendChild(tag);
        card.appendChild(header);

        const ans = document.createElement('p');
        ans.className = 'mb-2 lh-sm';
        ans.textContent = payload.answer || '';
        card.appendChild(ans);

        if (Array.isArray(payload.steps) && payload.steps.length > 0) {
            const ol = document.createElement('ol');
            ol.className = 'ps-3 mb-2 text-secondary';
            ol.style.fontSize = '0.8rem';
            payload.steps.forEach(s => {
                const li = document.createElement('li');
                li.className = 'mb-1';
                li.textContent = s;
                ol.appendChild(li);
            });
            card.appendChild(ol);
        }

        const note = document.createElement('div');
        note.className = 'pt-1 border-top text-muted';
        note.style.fontSize = '0.68rem';
        note.textContent = 'Virtual assistance guide. For emergencies, dial 112.';
        card.appendChild(note);

        wrapper.appendChild(card);
    } else if (role === 'error') {
        const errCard = document.createElement('div');
        errCard.className = 'jao-msg-bot border-danger-subtle';
        const txt = document.createElement('div');
        txt.className = 'text-danger small mb-2';
        txt.textContent = payload.message || 'Unable to reach JAO AI assistance service right now.';
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.className = 'btn btn-sm btn-civic-secondary py-1 px-2';
        retryBtn.textContent = 'Retry';
        retryBtn.onclick = () => {
            wrapper.remove();
            submitJaoQuery(payload.retryQuery);
        };
        errCard.appendChild(txt);
        errCard.appendChild(retryBtn);
        wrapper.appendChild(errCard);
    }

    msgContainer.appendChild(wrapper);
    if (chatBody) chatBody.scrollTop = chatBody.scrollHeight;

    if (persist && (role === 'user' || role === 'bot')) {
        try {
            const existing = JSON.parse(sessionStorage.getItem(JAO_STORAGE_KEY) || '[]');
            existing.push({ role, payload });
            sessionStorage.setItem(JAO_STORAGE_KEY, JSON.stringify(existing.slice(-20)));
        } catch (e) {}
    }
}

function restoreJaoHistory() {
    try {
        const saved = JSON.parse(sessionStorage.getItem(JAO_STORAGE_KEY) || '[]');
        if (Array.isArray(saved)) {
            saved.forEach(item => appendJaoMessage(item.role, item.payload, false));
        }
    } catch (e) {}
}

function submitJaoQuery(rawQuery) {
    const query = (rawQuery || '').trim();
    if (!query) return;
    if (query.length > 500) {
        showToast('Please keep your question concise (under 500 characters).', 'warning');
        return;
    }

    const queryInput = document.getElementById('jaoQueryInput');
    const msgContainer = document.getElementById('jaoMessages');
    const chatBody = document.getElementById('jaoChatBody');
    if (queryInput) queryInput.value = '';

    appendJaoMessage('user', { text: query }, true);

    const loaderRow = document.createElement('div');
    loaderRow.className = 'jao-msg-bot text-muted d-flex align-items-center gap-2';
    loaderRow.innerHTML = '<span class="spinner-border spinner-border-sm text-primary" role="status"></span><span>JAO AI is preparing your guidance...</span>';
    if (msgContainer) {
        msgContainer.appendChild(loaderRow);
        if (chatBody) chatBody.scrollTop = chatBody.scrollHeight;
    }

    fetch('/api/ai/help', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-CSRFToken': getCsrfToken()
        },
        body: JSON.stringify({ query: query, lang: currentJaoLang })
    })
    .then(res => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
    })
    .then(data => {
        loaderRow.remove();
        if (data && data.success) {
            appendJaoMessage('bot', {
                category: data.category,
                answer: data.answer,
                steps: data.steps || []
            }, true);
        } else {
            appendJaoMessage('error', { retryQuery: query }, false);
        }
    })
    .catch(() => {
        loaderRow.remove();
        appendJaoMessage('error', { retryQuery: query }, false);
    });
}

/* ==========================================================================
   6. Notification Poller & CSRF Utility
   ========================================================================== */
function initNotificationPoller() {
    const badge = document.getElementById('navbarNotificationBadge');
    if (!badge || window.location.protocol === 'file:') return;

    setInterval(function() {
        fetch('/api/notifications/unread-count')
            .then(res => res.json())
            .then(data => {
                if (data.unread_count > 0) {
                    badge.textContent = data.unread_count;
                    badge.classList.remove('d-none');
                } else {
                    badge.classList.add('d-none');
                }
            })
            .catch(() => {});
    }, 45000);
}

function getCsrfToken() {
    const metaTag = document.querySelector('meta[name="csrf-token"]');
    if (metaTag) return metaTag.getAttribute('content');
    const inputTag = document.querySelector('input[name="csrf_token"]');
    if (inputTag) return inputTag.value;
    return '';
}

function showToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastContainer';
        container.style.position = 'fixed';
        container.style.bottom = '24px';
        container.style.left = '24px';
        container.style.zIndex = '99999';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `alert alert-${type} shadow-lg py-2 px-3 mb-2 d-flex align-items-center justify-content-between`;
    toast.style.minWidth = '280px';
    toast.style.borderRadius = '10px';

    const span = document.createElement('span');
    span.textContent = message;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn-close ms-2';
    closeBtn.style.fontSize = '0.75rem';
    closeBtn.onclick = () => toast.remove();

    toast.appendChild(span);
    toast.appendChild(closeBtn);
    container.appendChild(toast);

    setTimeout(() => {
        if (toast.parentElement) toast.remove();
    }, 4000);
}
