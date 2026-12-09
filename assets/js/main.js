/* ==========================================================================
   Дизайн+Код — единый скрипт сайта (assets/js/main.js)
   Подключается в <head> на всех страницах сайта.
   Содержит:
   1. Однократную анимацию прорисовки логотипа в шапке (до первого рендера)
   2. Десктопное меню с выпадающими подменю и мобильное меню
   3. Прорисовку логотипа в подвале при прокрутке
   4. Маску телефона, валидацию формы заявки и автозаполнение поля задачи
   5. Скрипты отдельных страниц (главная, портфолио, письма, реквизиты)
   ========================================================================== */

// 1. Анимация логотипа в шапке (выполняется синхронно до рендера, чтобы избежать мигания)
try {
  if (
    !sessionStorage.getItem('dc-logo-drawn') &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    document.documentElement.classList.add('logo-intro');
    sessionStorage.setItem('dc-logo-drawn', '1');
    addEventListener('DOMContentLoaded', function () {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          document.documentElement.classList.add('logo-drawn');
        });
      });
    });
  }
} catch (e) {}

(function () {
  'use strict';

  function init() {
    const page = document.body.dataset.page || '';

    /* ----------------------------------------------------------------------
       2. Выпадающие подменю в шапке и мобильное меню
       ---------------------------------------------------------------------- */
    const triggers = document.querySelectorAll('.nav-link[aria-controls]');
    function closeAllSubmenus(except) {
      triggers.forEach(t => {
        if (t === except) return;
        t.setAttribute('aria-expanded', 'false');
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.classList.remove('open');
      });
    }

    triggers.forEach(t => {
      t.addEventListener('click', e => {
        e.stopPropagation();
        const open = t.getAttribute('aria-expanded') === 'true';
        closeAllSubmenus(t);
        t.setAttribute('aria-expanded', String(!open));
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (panel) panel.classList.toggle('open', !open);
      });
    });

    document.addEventListener('click', e => {
      if (!e.target.closest('.nav-item')) closeAllSubmenus();
    });

    const menuBtn = document.getElementById('menu-toggle');
    const menu = document.getElementById('mobile-menu');
    function toggleMenu(force) {
      if (!menuBtn || !menu) return;
      const open = force ?? menuBtn.getAttribute('aria-expanded') !== 'true';
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
      menu.classList.toggle('open', open);
      document.body.style.overflow = open ? 'hidden' : '';
    }

    if (menuBtn && menu) {
      menuBtn.addEventListener('click', () => toggleMenu());
      menu.querySelectorAll('a').forEach(a => a.addEventListener('click', () => toggleMenu(false)));
    }

    /* ----------------------------------------------------------------------
       3. Подвал: логотип прорисовывается, когда подвал виден больше чем на 60%
       ---------------------------------------------------------------------- */
    const footer = document.querySelector('.footer');
    if (footer) {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        footer.classList.add('drawn');
      } else {
        function checkDraw() {
          const r = footer.getBoundingClientRect();
          if ((innerHeight - r.top) / Math.min(r.height, innerHeight) > 0.6) {
            footer.classList.add('drawn');
            removeEventListener('scroll', checkDraw);
          }
        }
        addEventListener('scroll', checkDraw, { passive: true });
        checkDraw();
      }
    }

    /* ----------------------------------------------------------------------
       4. Форма заявки: маска телефона, валидация, предзаполнение [data-discuss]
       ---------------------------------------------------------------------- */
    const phone = document.querySelector('#lead-form input[type="tel"]');
    if (phone) {
      function nationalDigits(v) {
        let d = v.replace(/\D/g, '');
        if (v.trim().startsWith('+7')) d = d.slice(1);
        else if (/^[78]\d{10}$/.test(d)) d = d.slice(1);
        return d;
      }

      let prevNational = '';
      function formatPhone(v) {
        let d = nationalDigits(v);
        if (!prevNational && /^[78]/.test(d)) d = d.slice(1);
        d = d.slice(0, 10);
        if (!d) return '';
        let out = '+7 (' + d.slice(0, 3);
        if (d.length >= 3) out += ') ' + d.slice(3, 6);
        if (d.length >= 6) out += '-' + d.slice(6, 8);
        if (d.length >= 8) out += '-' + d.slice(8, 10);
        return out;
      }

      phone.addEventListener('input', e => {
        if (e.inputType && e.inputType.startsWith('delete')) {
          if (!/\d/.test(phone.value.replace(/^\+7/, ''))) phone.value = '+7 (';
          prevNational = nationalDigits(phone.value);
          return;
        }
        phone.value = formatPhone(phone.value) || '+7 (';
        prevNational = nationalDigits(phone.value);
      });

      phone.addEventListener('focus', () => {
        if (!phone.value) phone.value = '+7 (';
      });
      phone.addEventListener('blur', () => {
        if (phone.value.replace(/\D/g, '').length <= 1) phone.value = '';
      });
    }

    const form = document.getElementById('lead-form');
    if (form) {
      form.addEventListener('submit', e => {
        e.preventDefault();
        const note = form.querySelector('.form-note');
        const bad = [...form.querySelectorAll('[required]')].find(f =>
          f.type === 'checkbox'
            ? !f.checked
            : f.type === 'tel'
              ? f.value.replace(/\D/g, '').length !== 11
              : !f.value.trim()
        );
        if (bad) {
          if (note) {
            note.textContent =
              bad.type === 'checkbox'
                ? 'Нужно согласие на обработку данных'
                : bad.type === 'tel'
                  ? 'Введите телефон полностью'
                  : 'Заполните имя';
          }
          bad.focus();
          return;
        }
        if (note) note.textContent = '';
        form.classList.add('sent');
      });

      const formReset = document.getElementById('form-reset');
      if (formReset) {
        formReset.addEventListener('click', () => {
          form.reset();
          form.classList.remove('sent');
          const nameInput = form.querySelector('input[name="name"]');
          if (nameInput) nameInput.focus();
        });
      }
    }

    // Предзаполнение поля «Задача» по клику на CTA-кнопки [data-discuss]
    const discussLinks = document.querySelectorAll('[data-discuss]');
    if (discussLinks.length) {
      const discussTemplates = {
        portfolio: topic => 'Хочу обсудить проект по примеру «' + topic + '».\n\nМоя задача: ',
        support: topic => topic + '.\nСайт: \nЗадача: ',
        'integrations-1c': topic => topic + '.\nКонфигурация 1С: \nРедакция Битрикс: ',
        'licenses-bitrix-renewal': topic => topic + '.\nСайт: \nРедакция: ',
        'licenses-bitrix24': topic => topic + '.\nЧисло сотрудников: \nНужные инструменты: '
      };

      discussLinks.forEach(link => {
        link.addEventListener('click', () => {
          const topic = link.dataset.discuss;
          const task = document.querySelector('#lead-form textarea[name="task"]');
          if (!task) return;
          if (page === 'portfolio') {
            task.value = discussTemplates.portfolio(topic);
          } else if (!task.value.trim()) {
            const tpl = discussTemplates[page];
            task.value = tpl ? tpl(topic) : topic + '.\n\n';
          }
        });
      });
    }

    /* ----------------------------------------------------------------------
       5. Главная страница (page-home)
       ---------------------------------------------------------------------- */
    if (page === 'home') {
      // Поправка на ширину шрифта для крупного заголовка первого экрана
      async function fitFont() {
        await document.fonts.ready;
        const probe = fam => {
          const s = document.createElement('span');
          s.textContent = 'Разработка сайтов на 1С-Битрикс';
          s.style.cssText =
            'position:absolute;visibility:hidden;white-space:nowrap;font-size:100px;letter-spacing:var(--tls);font-weight:var(--tw);font-family:' +
            fam;
          document.body.appendChild(s);
          const w = s.getBoundingClientRect().width;
          s.remove();
          return w;
        };
        const k = probe('var(--font)') / probe('"Inter Tight"');
        document.documentElement.style.setProperty('--fk', Math.max(1, k).toFixed(3));
      }
      fitFont();

      // Появление блоков снизу вверх при прокрутке
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
        const groups = [
          '.hb-left > *', '.hb-index-head, .hb-row',
          '.works-head > *', '.wrow', '.works-foot',
          '.process-label, .phrase', '.note',
          '#bitrix24 .sec-head > *', '.acc-item', '.b24-foot',
          '.manifest > *', '.fact',
          '#trust .sec-label, .letters > *', '.ievent',
          '.contact-head > *', '.form-intro, .form'
        ];
        const io = new IntersectionObserver(
          entries =>
            entries.forEach(e => {
              if (!e.isIntersecting) return;
              const el = e.target;
              el.classList.add('in');
              io.unobserve(el);
              el.addEventListener('transitionend', function done(ev) {
                if (ev.target !== el || ev.propertyName !== 'transform') return;
                el.removeEventListener('transitionend', done);
                el.classList.remove('rv', 'in');
                el.style.removeProperty('--rd');
              });
            }),
          { rootMargin: '0px 0px -8% 0px' }
        );
        groups.forEach(sel =>
          document.querySelectorAll(sel).forEach((el, i) => {
            el.classList.add('rv');
            el.style.setProperty('--rd', Math.min(i, 6) * 0.08 + 's');
            io.observe(el);
          })
        );
      }

      // Превью кейса у курсора в списке портфолио
      const wprev = document.querySelector('.wpreview');
      if (wprev && matchMedia('(hover: hover) and (min-width: 721px)').matches) {
        const wimg = wprev.querySelector('img');
        const wdom = wprev.querySelector('b');
        let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
        const loop = () => {
          x += (tx - x) * 0.18;
          y += (ty - y) * 0.18;
          wprev.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${wprev.classList.contains('on') ? 1 : 0.92})`;
          raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0;
        };
        document.querySelectorAll('.wrow').forEach(row => {
          row.addEventListener('mouseenter', e => {
            if (wimg) wimg.src = row.dataset.img;
            if (wdom) wdom.textContent = row.dataset.domain;
            if (!wprev.classList.contains('on')) {
              x = tx = e.clientX;
              y = ty = e.clientY;
            }
            wprev.classList.add('on');
          });
          row.addEventListener('mousemove', e => {
            tx = e.clientX + 40;
            ty = e.clientY;
            if (!raf) raf = requestAnimationFrame(loop);
          });
          row.addEventListener('mouseleave', () => {
            wprev.classList.remove('on');
            if (!raf) raf = requestAnimationFrame(loop);
          });
        });
      }

      // Карусель готовых решений
      document.querySelectorAll('[data-carousel]').forEach(car => {
        const slides = [...car.querySelectorAll('.ievent-slide')];
        const dots = [...car.querySelectorAll('.ievent-dot')];
        const counter = car.querySelector('[data-counter]');
        const pad = n => String(n).padStart(2, '0');
        let idx = 0, touchX = 0;

        function show(n) {
          idx = (n + slides.length) % slides.length;
          slides.forEach((s, i) => s.classList.toggle('active', i === idx));
          dots.forEach((d, i) => d.setAttribute('aria-selected', String(i === idx)));
          if (counter) counter.textContent = `${pad(idx + 1)} / ${pad(slides.length)}`;
        }

        car.querySelector('[data-prev]')?.addEventListener('click', () => show(idx - 1));
        car.querySelector('[data-next]')?.addEventListener('click', () => show(idx + 1));
        dots.forEach((d, i) => d.addEventListener('click', () => show(i)));
        car.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
        car.addEventListener(
          'touchend',
          e => {
            const dx = e.changedTouches[0].clientX - touchX;
            if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1));
          },
          { passive: true }
        );
      });
    }

    /* ----------------------------------------------------------------------
       6. Страница «Портфолио» (page-portfolio): фильтрация кейсов
       ---------------------------------------------------------------------- */
    const filters = document.querySelectorAll('.filter');
    const projects = document.querySelectorAll('.project-card');
    if (filters.length && projects.length) {
      const filterEmpty = document.getElementById('filter-empty');
      const filterEmptyLabel = document.getElementById('filter-empty-label');
      const filterEmptyCta = document.getElementById('filter-empty-cta');
      const filterReset = document.getElementById('filter-reset');
      const typeLabels = {
        store: 'Интернет-магазин',
        corporate: 'Корпоративный сайт',
        services: 'Сайт услуг',
        landing: 'Лендинг'
      };

      filters.forEach(b => {
        const key = b.dataset.filter;
        const count = key === 'all' ? projects.length : [...projects].filter(c => c.dataset.type === key).length;
        const cnt = b.querySelector('.filter-count');
        if (cnt) cnt.textContent = String(count).padStart(2, '0');
      });

      function applyFilter(selected) {
        filters.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === selected)));
        let visible = 0;
        projects.forEach(card => {
          const hide = selected !== 'all' && card.dataset.type !== selected;
          card.hidden = hide;
          if (!hide) visible++;
        });
        if (filterEmpty) {
          filterEmpty.hidden = visible > 0;
          if (visible === 0) {
            const label = typeLabels[selected] || 'Выбранный тип';
            if (filterEmptyLabel) filterEmptyLabel.textContent = label;
            if (filterEmptyCta) filterEmptyCta.dataset.discuss = label;
          }
        }
      }

      filters.forEach(button => button.addEventListener('click', () => applyFilter(button.dataset.filter)));
      if (filterReset) filterReset.addEventListener('click', () => applyFilter('all'));

      const initType = new URLSearchParams(location.search).get('type');
      if (initType && [...filters].some(b => b.dataset.filter === initType)) {
        applyFilter(initType);
      }
    }

    /* ----------------------------------------------------------------------
       7. Страница «Благодарственные письма» (page-letters): lightbox
       ---------------------------------------------------------------------- */
    const lb = document.getElementById('lightbox');
    let closeLightboxFn = null;
    let renderLightboxFn = null;
    let activeLetterIndex = 0;

    if (lb) {
      const letters = [
        { num: '01', title: 'Благодарственное письмо 01', projectUrl: '../portfolio/' },
        { num: '02', title: 'Благодарственное письмо 02', projectUrl: '../portfolio/' },
        { num: '03', title: 'Благодарственное письмо 03', projectUrl: '../portfolio/' },
        { num: '04', title: 'Благодарственное письмо 04', projectUrl: '../portfolio/' },
        { num: '05', title: 'Благодарственное письмо 05', projectUrl: '../portfolio/' },
        { num: '06', title: 'Благодарственное письмо 06', projectUrl: '../portfolio/' }
      ];
      const lbNum = document.getElementById('lb-num');
      const lbTitle = document.getElementById('lb-title');
      const lbSheetNum = document.getElementById('lb-sheet-num');
      const lbProject = document.getElementById('lb-project');
      const lbClose = document.getElementById('lb-close');
      let lastFocused = null;

      function renderLightbox(idx) {
        activeLetterIndex = (idx + letters.length) % letters.length;
        const item = letters[activeLetterIndex];
        if (lbNum) lbNum.textContent = item.num + ' / ' + String(letters.length).padStart(2, '0');
        if (lbTitle) lbTitle.textContent = item.title;
        if (lbSheetNum) lbSheetNum.textContent = 'Письмо ' + item.num;
        if (lbProject) lbProject.href = item.projectUrl;
      }

      function openLightbox(idx, triggerEl) {
        lastFocused = triggerEl || document.activeElement;
        renderLightbox(idx);
        lb.classList.add('open');
        lb.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        if (lbClose) lbClose.focus();
      }

      function closeLightbox() {
        if (!lb.classList.contains('open')) return;
        lb.classList.remove('open');
        lb.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
        if (lastFocused) lastFocused.focus();
      }

      closeLightboxFn = closeLightbox;
      renderLightboxFn = renderLightbox;

      document.querySelectorAll('[data-letter-open]').forEach(btn => {
        btn.addEventListener('click', () => openLightbox(Number(btn.dataset.letterOpen), btn));
      });
      if (lbClose) lbClose.addEventListener('click', closeLightbox);
      lb.addEventListener('click', e => { if (e.target === lb) closeLightbox(); });
      document.getElementById('lb-prev')?.addEventListener('click', () => renderLightbox(activeLetterIndex - 1));
      document.getElementById('lb-next')?.addEventListener('click', () => renderLightbox(activeLetterIndex + 1));
    }

    /* ----------------------------------------------------------------------
       8. Страница «Документы и реквизиты» (page-company-documents): копирование
       ---------------------------------------------------------------------- */
    const copyBtn = document.getElementById('copy-req');
    const copyStatus = document.getElementById('copy-status');
    if (copyBtn && copyStatus) {
      const requisitesText = [
        'ООО «ДИЗАЙНКОД»',
        'Полное наименование: Общество с ограниченной ответственностью «ДИЗАЙНКОД»',
        'ИНН: 7736666610',
        'КПП: 773601001',
        'ОГРН: 5137746015138',
        'Юридический адрес: 117393, Москва, ул. Академика Пилюгина, д. 14, корп. 2, кв. 582',
        'Телефон: +7 (926) 290-14-20',
        'E-mail: ask@designcodes.ru'
      ].join('\n');

      let copyTimer = null;
      function showCopied(msg) {
        copyStatus.textContent = msg;
        clearTimeout(copyTimer);
        copyTimer = setTimeout(() => { copyStatus.textContent = ''; }, 3500);
      }

      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(requisitesText);
          showCopied('Реквизиты скопированы');
        } catch {
          const ta = document.createElement('textarea');
          ta.value = requisitesText;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          showCopied('Реквизиты скопированы');
        }
      });
    }

    /* ----------------------------------------------------------------------
       9. Глобальная обработка клавиатуры (Escape / стрелки в lightbox)
       ---------------------------------------------------------------------- */
    document.addEventListener('keydown', e => {
      if (lb && lb.classList.contains('open')) {
        if (e.key === 'Escape') { closeLightboxFn(); return; }
        if (e.key === 'ArrowLeft') { renderLightboxFn(activeLetterIndex - 1); return; }
        if (e.key === 'ArrowRight') { renderLightboxFn(activeLetterIndex + 1); return; }
      }
      if (e.key === 'Escape') {
        const opened = document.querySelector('.nav-link[aria-expanded="true"]');
        closeAllSubmenus();
        if (opened) opened.focus();
        toggleMenu(false);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
