/* KUMITE '88 — lang.js : English / Русский / Українська */
'use strict';
(function (K) {
  // key: [en, ru, uk]
  const T = {
    insertCoin: ['INSERT COIN', 'INSERT COIN', 'INSERT COIN'],
    tapStart: ['TAP OR PRESS START', 'НАЖМИ START', 'НАТИСНИ START'],
    tagline: ['Hong Kong, 1988. The tournament awaits.', 'Гонконг, 1988. Турнир ждёт.', 'Гонконг, 1988. Турнір чекає.'],
    skip: ['tap to skip', 'нажми, чтобы пропустить', 'торкнись, щоб пропустити'],
    // main menu
    arcade: ['ARCADE', 'АРКАДА', 'АРКАДА'], kumite: ['KUMITE', 'КУМИТЭ', 'КУМІТЕ'], survival: ['SURVIVAL', 'ВЫЖИВАНИЕ', 'ВИЖИВАННЯ'],
    versus: ['VERSUS', 'ДУЭЛЬ', 'ДУЕЛЬ'], training: ['TRAINING', 'ТРЕНИРОВКА', 'ТРЕНУВАННЯ'], mokuso: ['MOKUSO', 'ДЗЕН', 'ДЗЕН'],
    records: ['RECORDS', 'РЕКОРДЫ', 'РЕКОРДИ'], settings: ['SETTINGS', 'НАСТРОЙКИ', 'НАЛАШТУВАННЯ'],
    d_arcade: ['Classic bouts to two points, bonus stage, high score', 'Классические бои до двух очков, бонус-этап, рекорд', 'Класичні бої до двох очок, бонус-етап, рекорд'],
    d_kumite: ['Tournament of 8 masters: health, stamina, K.O.', 'Турнир 8 мастеров: здоровье, выносливость, нокаут', 'Турнір 8 майстрів: здоров’я, витривалість, нокаут'],
    d_survival: ['Endless opponents, little recovery', 'Бесконечные соперники, мало восстановления', 'Нескінченні суперники, мало відновлення'],
    d_versus: ['Two players, one device', 'Двое игроков на одном устройстве', 'Двоє гравців на одному пристрої'],
    d_training: ['Lessons, dummy, hitboxes', 'Уроки, манекен, хитбоксы', 'Уроки, манекен, хітбокси'],
    d_mokuso: ['Calm practice. No timer, no score.', 'Спокойная практика. Без таймера и очков.', 'Спокійна практика. Без таймера й очок.'],
    continueT: ['CONTINUE TOURNAMENT', 'ПРОДОЛЖИТЬ ТУРНИР', 'ПРОДОВЖИТИ ТУРНІР'], newT: ['NEW TOURNAMENT', 'НОВЫЙ ТУРНИР', 'НОВИЙ ТУРНІР'],
    round: ['ROUND', 'РАУНД', 'РАУНД'], bout: ['BOUT', 'БОЙ', 'БІЙ'],
    diff: ['DIFFICULTY', 'СЛОЖНОСТЬ', 'СКЛАДНІСТЬ'],
    d0: ['STUDENT', 'УЧЕНИК', 'УЧЕНЬ'], d1: ['FIGHTER', 'БОЕЦ', 'БОЄЦЬ'], d2: ['MASTER', 'МАСТЕР', 'МАЙСТЕР'], d3: ['SENSEI', 'СЕНСЕЙ', 'СЕНСЕЙ'], d4: ['LEGEND', 'ЛЕГЕНДА', 'ЛЕГЕНДА'],
    selFighter: ['CHOOSE YOUR FIGHTER', 'ВЫБЕРИ БОЙЦА', 'ОБЕРИ БІЙЦЯ'], selArena: ['CHOOSE ARENA', 'ВЫБЕРИ АРЕНУ', 'ОБЕРИ АРЕНУ'],
    rules: ['RULES', 'ПРАВИЛА', 'ПРАВИЛА'], r_sport: ['SPORT (POINTS)', 'СПОРТ (ОЧКИ)', 'СПОРТ (ОЧКИ)'], r_kumite: ['KUMITE (K.O.)', 'КУМИТЭ (НОКАУТ)', 'КУМІТЕ (НОКАУТ)'],
    start: ['START', 'НАЧАТЬ', 'ПОЧАТИ'], back: ['BACK', 'НАЗАД', 'НАЗАД'], locked: ['LOCKED', 'ЗАКРЫТО', 'ЗАКРИТО'], random: ['RANDOM', 'СЛУЧАЙНО', 'ВИПАДКОВО'],
    p1: ['PLAYER 1', 'ИГРОК 1', 'ГРАВЕЦЬ 1'], p2: ['PLAYER 2', 'ИГРОК 2', 'ГРАВЕЦЬ 2'], ok: ['OK', 'OK', 'OK'],
    // pause
    paused: ['PAUSE', 'ПАУЗА', 'ПАУЗА'], resume: ['RESUME', 'ПРОДОЛЖИТЬ', 'ПРОДОВЖИТИ'], restart: ['RESTART', 'ЗАНОВО', 'ЗАНОВО'],
    quit: ['QUIT TO MENU', 'В МЕНЮ', 'ДО МЕНЮ'], moveList: ['MOVE LIST', 'СПИСОК ПРИЁМОВ', 'СПИСОК ПРИЙОМІВ'],
    // results
    victory: ['VICTORY', 'ПОБЕДА', 'ПЕРЕМОГА'], defeat: ['DEFEAT', 'ПОРАЖЕНИЕ', 'ПОРАЗКА'], next: ['NEXT', 'ДАЛЕЕ', 'ДАЛІ'], retry: ['RETRY', 'ЕЩЁ РАЗ', 'ЩЕ РАЗ'],
    menu: ['MENU', 'МЕНЮ', 'МЕНЮ'], cont: ['CONTINUE?', 'ПРОДОЛЖИТЬ?', 'ПРОДОВЖИТИ?'], gameOver: ['GAME OVER', 'ИГРА ОКОНЧЕНА', 'ГРУ ЗАКІНЧЕНО'],
    by_points: ['by points', 'по очкам', 'за очками'], by_ko: ['by K.O.', 'нокаутом', 'нокаутом'], by_hantei: ['judges’ decision', 'решением судей', 'рішенням суддів'], by_decision: ['decision on health', 'решение по здоровью', 'рішення за здоров’ям'], by_time: ['on time', 'по времени', 'за часом'],
    timeBonus: ['TIME BONUS', 'БОНУС ВРЕМЕНИ', 'БОНУС ЧАСУ'], perfectBonus: ['PERFECT BONUS', 'БЕЗ ПРОПУЩЕННЫХ', 'БЕЗ ПРОПУЩЕНИХ'], total: ['TOTAL', 'ИТОГО', 'РАЗОМ'],
    hits: ['Hits', 'Попадания', 'Влучання'], blocked: ['Blocked', 'Заблокировано', 'Заблоковано'], counters: ['Counters', 'Контратаки', 'Контратаки'], parries: ['Parries', 'Парирования', 'Парирування'], combo: ['Best combo', 'Лучшая связка', 'Найкраща зв’язка'], feints: ['Feints', 'Финты', 'Фінти'],
    winsP: ['{n} WINS', 'ПОБЕДИЛ {n}', 'ПЕРЕМІГ {n}'], champion: ['CHAMPION', 'ЧЕМПИОН', 'ЧЕМПІОН'],
    nextOpp: ['NEXT OPPONENT', 'СЛЕДУЮЩИЙ СОПЕРНИК', 'НАСТУПНИЙ СУПЕРНИК'], streak: ['WINS IN A ROW', 'ПОБЕД ПОДРЯД', 'ПЕРЕМОГ ПОСПІЛЬ'], restored: ['Health restored +{n}%', 'Здоровье +{n}%', 'Здоров’я +{n}%'],
    bonusLabel: ['Break the flying pots!', 'Разбей летящие кувшины!', 'Розбий летючі глечики!'], bonusResult: ['POTS BROKEN', 'РАЗБИТО КУВШИНОВ', 'РОЗБИТО ГЛЕЧИКІВ'],
    bonusHint: ['They fly in from both sides. Push the stick toward a jar and you turn to face it.', 'Летят с обеих сторон. Толкни стик к кувшину — боец развернётся к нему.', 'Летять з обох боків. Штовхни стік до глечика — боєць розвернеться до нього.'],
    potStreak: ['STREAK', 'СЕРИЯ', 'СЕРІЯ'], bestStreak: ['BEST STREAK', 'ЛУЧШАЯ СЕРИЯ', 'НАЙКРАЩА СЕРІЯ'], bScore: ['SCORE', 'ОЧКИ', 'ОЧКИ'],
    trainPartner: ['Training partner', 'Спарринг-партнёр', 'Спаринг-партнер'], bonusPractice: ['Bonus: flying jars', 'Бонус: летящие кувшины', 'Бонус: летючі глечики'],
    d_bonusPr: ['Break jars in any arena, as many times as you like', 'Бей кувшины на любой арене сколько угодно', 'Розбивай глечики на будь-якій арені скільки завгодно'],
    enterName: ['ENTER YOUR INITIALS', 'ВВЕДИ ИНИЦИАЛЫ', 'ВВЕДИ ІНІЦІАЛИ'], newHi: ['NEW HIGH SCORE!', 'НОВЫЙ РЕКОРД!', 'НОВИЙ РЕКОРД!'],
    adapt: ['{n} has read your {m}', '{n} разгадал твой {m}', '{n} розгадав твій {m}'],
    // calls (subtitles)
    c_hajime: ['Begin!', 'Начали!', 'Починайте!'], c_yame: ['Stop!', 'Стоп!', 'Стоп!'], c_ippon: ['Full point', 'Полное очко', 'Повне очко'], c_wasaari: ['HALF POINT', 'ВАДЗА-АРИ', 'ВАДЗА-АРІ'],
    c_shobu: ['The bout is decided', 'Поединок решён', 'Поєдинок вирішено'], c_rei: ['Bow', 'Поклон', 'Уклін'], c_hantei: ['Judges decide', 'Решение судей', 'Рішення суддів'], c_aiuchi: ['Simultaneous — no point', 'Одновременно — без очка', 'Одночасно — без очка'],
    c_time: ['Time is up', 'Время вышло', 'Час вийшов'], c_encho: ['Extension: first point wins', 'Продление: первое очко побеждает', 'Подовження: перше очко перемагає'], c_bonus: ['Bonus stage', 'Бонус-этап', 'Бонус-етап'],
    // moves
    m_jab: ['Jab', 'Джеб', 'Джеб'], m_gyk: ['Reverse punch', 'Обратный удар', 'Зворотний удар'], m_lp: ['Low punch', 'Нижний удар', 'Нижній удар'], m_fk: ['Front kick', 'Прямой удар ногой', 'Прямий удар ногою'],
    m_rh: ['Roundhouse kick', 'Круговой удар', 'Круговий удар'], m_bk: ['Spinning back kick', 'Удар с разворота', 'Удар з розвороту'], m_sw: ['Leg sweep', 'Подсечка', 'Підсічка'], m_jk: ['Jump kick', 'Удар в прыжке', 'Удар у стрибку'], m_ap: ['Air punch', 'Удар рукой в прыжке', 'Удар рукою в стрибку'],
    m_block: ['Block (hold)', 'Блок (удерживать)', 'Блок (утримувати)'], m_lblock: ['Low block', 'Нижний блок', 'Нижній блок'], m_dodge: ['Dodge', 'Уклон', 'Ухилення'], m_feint: ['Feint', 'Финт', 'Фінт'], m_parry: ['Parry → counter', 'Парирование → контратака', 'Парирування → контратака'], m_combo: ['Combo', 'Связка', 'Зв’язка'], m_jump: ['Jump', 'Прыжок', 'Стрибок'], m_crouch: ['Crouch', 'Присед', 'Присід'],
    h_jab: ['PUNCH', 'РУКА', 'РУКА'], h_gyk: ['→ + PUNCH', '→ + РУКА', '→ + РУКА'], h_lp: ['↓ + PUNCH', '↓ + РУКА', '↓ + РУКА'], h_fk: ['KICK', 'НОГА', 'НОГА'], h_rh: ['→ + KICK', '→ + НОГА', '→ + НОГА'], h_bk: ['← + KICK', '← + НОГА', '← + НОГА'], h_sw: ['↓ + KICK', '↓ + НОГА', '↓ + НОГА'], h_jk: ['↑ + KICK', '↑ + НОГА', '↑ + НОГА'],
    h_block: ['hold BLOCK', 'держи БЛОК', 'тримай БЛОК'], h_lblock: ['↓ + BLOCK', '↓ + БЛОК', '↓ + БЛОК'], h_dodge: ['DODGE', 'УКЛОН', 'УХИЛ'], h_feint: ['attack, then BLOCK during wind-up', 'атака, затем БЛОК на замахе', 'атака, потім БЛОК на замаху'], h_parry: ['BLOCK right before the hit', 'БЛОК прямо перед ударом', 'БЛОК саме перед ударом'], h_combo: ['attack again as the first one lands', 'атакуй снова, когда первый удар попал', 'атакуй знову, щойно перший удар влучив'],
    m_dash: ['Dash', 'Рывок', 'Ривок'],
    h_dash: ['double-tap ← or →', 'двойное ← или →', 'подвійне ← або →'],
    m_rise: ['Quick rise / back roll', 'Быстрый подъём / перекат', 'Швидкий підйом / перекид'],
    h_rise: ['knocked down: any button · ← + button — roll away', 'на полу: любая кнопка · ← + кнопка — перекат назад', 'на підлозі: будь-яка кнопка · ← + кнопка — перекид назад'],
    feel: ['Tilt the stick to walk, push it to the edge to run. A hard flick up jumps — a light downward tilt does not crouch. Double-tap forward or back to dash. A direction a moment before the button still counts. Knocked down: tap any button to spring up, hold back to roll away.', 'Наклони стик — шаг, упри в край — бег. Резко вверх — прыжок, лёгкий вниз не сажает в присед. Двойное вперёд или назад — рывок. Направление за миг до кнопки всё ещё считается. Сбили с ног — жми любую кнопку, чтобы вскочить, или держи назад — перекат.', 'Нахили стік — крок, упри в край — біг. Різко вгору — стрибок, легкий вниз не саджає в присід. Подвійне вперед чи назад — ривок. Напрям за мить до кнопки все ще зараховується. Збили з ніг — тисни будь-яку кнопку, щоб схопитися, або тримай назад — перекид.'],
    b_punch: ['PUNCH', 'РУКА', 'РУКА'], b_kick: ['KICK', 'НОГА', 'НОГА'], b_block: ['BLOCK', 'БЛОК', 'БЛОК'], b_dodge: ['DODGE', 'УКЛОН', 'УХИЛ'],
    k_up: ['Up / jump', 'Вверх / прыжок', 'Вгору / стрибок'], k_down: ['Down / crouch', 'Вниз / присед', 'Вниз / присід'], k_left: ['Left', 'Влево', 'Ліворуч'], k_right: ['Right', 'Вправо', 'Праворуч'],
    k_punch: ['Punch', 'Рука', 'Рука'], k_kick: ['Kick', 'Нога', 'Нога'], k_block: ['Block', 'Блок', 'Блок'], k_dodge: ['Dodge', 'Уклон', 'Ухил'], k_pause: ['Pause', 'Пауза', 'Пауза'],
    pressKey: ['Press a key…', 'Нажми клавишу…', 'Натисни клавішу…'],
    // training
    lessons: ['LESSONS', 'УРОКИ', 'УРОКИ'], dummy: ['DUMMY', 'МАНЕКЕН', 'МАНЕКЕН'], hitboxes: ['HITBOXES', 'ХИТБОКСЫ', 'ХІТБОКСИ'], free: ['FREE PRACTICE', 'СВОБОДНАЯ ПРАКТИКА', 'ВІЛЬНА ПРАКТИКА'],
    dm_stand: ['Stand', 'Стоит', 'Стоїть'], dm_block: ['Blocks', 'Блокирует', 'Блокує'], dm_crouch: ['Crouches', 'Приседает', 'Присідає'], dm_jump: ['Jumps', 'Прыгает', 'Стрибає'], dm_attack: ['Attacks', 'Атакует', 'Атакує'], dm_cpu: ['CPU fighter', 'Боец-ИИ', 'Боєць-ШІ'],
    lessonDone: ['LESSON COMPLETE', 'УРОК ПРОЙДЕН', 'УРОК ПРОЙДЕНО'], allLessons: ['All lessons complete!', 'Все уроки пройдены!', 'Усі уроки пройдено!'],
    L1: ['Move: walk forward and back', 'Движение: шаги вперёд и назад', 'Рух: кроки вперед і назад'],
    L2: ['Land 3 jabs (PUNCH)', 'Попади 3 джебами (РУКА)', 'Влуч 3 джебами (РУКА)'],
    L3: ['Land a roundhouse kick (→ + KICK)', 'Попади круговым (→ + НОГА)', 'Влуч круговим (→ + НОГА)'],
    L4: ['Block 3 attacks (hold BLOCK)', 'Заблокируй 3 атаки (держи БЛОК)', 'Заблокуй 3 атаки (тримай БЛОК)'],
    L5: ['Dodge 2 attacks (DODGE)', 'Уклонись от 2 атак (УКЛОН)', 'Ухились від 2 атак (УХИЛ)'],
    L6: ['Sweep the dummy (↓ + KICK)', 'Сделай подсечку (↓ + НОГА)', 'Зроби підсічку (↓ + НОГА)'],
    L7: ['Land a jump kick (↑ + KICK)', 'Попади ударом в прыжке (↑ + НОГА)', 'Влуч ударом у стрибку (↑ + НОГА)'],
    L8: ['Parry: press BLOCK just before a hit', 'Парирование: БЛОК прямо перед ударом', 'Парирування: БЛОК саме перед ударом'],
    L9: ['Feint (attack → BLOCK), then land a hit', 'Финт (атака → БЛОК), затем попади', 'Фінт (атака → БЛОК), потім влуч'],
    L10: ['Land a 2-hit combo', 'Проведи связку из 2 ударов', 'Проведи зв’язку з 2 ударів'],
    // records
    stats: ['STATISTICS', 'СТАТИСТИКА', 'СТАТИСТИКА'], achievements: ['ACHIEVEMENTS', 'ДОСТИЖЕНИЯ', 'ДОСЯГНЕННЯ'], leaderboard: ['HIGH SCORES', 'ТАБЛИЦА РЕКОРДОВ', 'ТАБЛИЦЯ РЕКОРДІВ'], belt: ['BELT', 'ПОЯС', 'ПОЯС'], unlocks: ['UNLOCKS', 'ОТКРЫТО', 'ВІДКРИТО'],
    st_fights: ['Fights', 'Бои', 'Бої'], st_wins: ['Wins', 'Победы', 'Перемоги'], st_losses: ['Losses', 'Поражения', 'Поразки'], st_ippons: ['Ippons', 'Иппоны', 'Іппони'], st_kos: ['Knockouts', 'Нокауты', 'Нокаути'], st_best: ['Best survival', 'Лучшее выживание', 'Найкраще виживання'], st_time: ['Time played', 'Время в игре', 'Час у грі'], st_champ: ['Tournaments won', 'Выигранные турниры', 'Виграні турніри'],
    noScores: ['No records yet', 'Рекордов пока нет', 'Рекордів поки немає'], xp: ['XP', 'ОПЫТ', 'ДОСВІД'], toNext: ['to next belt', 'до следующего пояса', 'до наступного поясу'],
    belt0: ['White belt', 'Белый пояс', 'Білий пояс'], belt1: ['Yellow belt', 'Жёлтый пояс', 'Жовтий пояс'], belt2: ['Orange belt', 'Оранжевый пояс', 'Помаранчевий пояс'], belt3: ['Green belt', 'Зелёный пояс', 'Зелений пояс'], belt4: ['Blue belt', 'Синий пояс', 'Синій пояс'], belt5: ['Brown belt', 'Коричневый пояс', 'Коричневий пояс'], belt6: ['Black belt', 'Чёрный пояс', 'Чорний пояс'],
    newBelt: ['NEW BELT!', 'НОВЫЙ ПОЯС!', 'НОВИЙ ПОЯС!'], achUnlocked: ['Achievement', 'Достижение', 'Досягнення'], arenaUnlocked: ['Arena unlocked', 'Открыта арена', 'Відкрито арену'], fighterUnlocked: ['Fighter unlocked', 'Открыт боец', 'Відкрито бійця'],
    // settings
    language: ['LANGUAGE', 'ЯЗЫК', 'МОВА'], visual: ['VISUAL MODE', 'ВИЗУАЛЬНЫЙ РЕЖИМ', 'ВІЗУАЛЬНИЙ РЕЖИМ'], classic: ['CLASSIC 1984', 'CLASSIC 1984', 'CLASSIC 1984'], modern: ['KUMITE 1988', 'KUMITE 1988', 'KUMITE 1988'], pixel88: ['PIXEL 1988', 'PIXEL 1988', 'PIXEL 1988'],
    blood: ['Blood effects', 'Эффекты крови', 'Ефекти крові'], replayOpt: ['KO replay', 'Повтор нокаута', 'Повтор нокауту'], replay: ['REPLAY', 'ПОВТОР', 'ПОВТОР'],
    introCap: ['UNDERGROUND KUMITE', 'ПОДПОЛЬНОЕ КУМИТЕ', 'ПІДПІЛЬНЕ КУМІТЕ'], introCap2: ['Full contact. One winner.', 'Полный контакт. Один победитель.', 'Повний контакт. Один переможець.'],
    quality: ['Graphics quality', 'Качество графики', 'Якість графіки'], q_high: ['HIGH', 'ВЫСОКОЕ', 'ВИСОКА'], q_med: ['MEDIUM', 'СРЕДНЕЕ', 'СЕРЕДНЯ'], q_low: ['ECONOMY', 'ЭКОНОМ', 'ЕКОНОМ'],
    crt: ['CRT curvature & vignette (pixel modes)', 'Кинескоп и виньетка (пиксельные режимы)', 'Кінескоп і віньєтка (піксельні режими)'], scan: ['Scanlines (pixel modes)', 'Строки развёртки (пиксельные режимы)', 'Рядки розгортки (піксельні режими)'], glow: ['Pixel glow', 'Свечение пикселей', 'Світіння пікселів'],
    musicVol: ['Music', 'Музыка', 'Музика'], sfxVol: ['Effects', 'Эффекты', 'Ефекти'], voice: ['Referee voice', 'Голос судьи', 'Голос судді'],
    controls: ['CONTROLS', 'УПРАВЛЕНИЕ', 'КЕРУВАННЯ'], layout: ['Touch layout', 'Сенсорная схема', 'Сенсорна схема'], lay_btn: ['Stick + buttons', 'Джойстик + кнопки', 'Джойстик + кнопки'], lay_dual: ['Two sticks (1984 style)', 'Два джойстика (как в 1984)', 'Два джойстики (як у 1984)'],
    cSize: ['Scale', 'Масштаб', 'Масштаб'], cAlpha: ['Opacity', 'Прозрачность', 'Прозорість'], cX: ['Edge offset', 'Отступ от края', 'Відступ від краю'], cY: ['Height', 'Высота', 'Висота'], floating: ['Floating stick', 'Плавающий джойстик', 'Плаваючий джойстик'], haptics: ['Haptics', 'Вибро-отклик', 'Тактильний відгук'],
    touchShow: ['On-screen controls', 'Экранное управление', 'Екранне керування'], auto: ['AUTO', 'АВТО', 'АВТО'], on: ['ON', 'ВКЛ', 'УВІМК'], off: ['OFF', 'ВЫКЛ', 'ВИМК'],
    keys: ['KEYBOARD', 'КЛАВИАТУРА', 'КЛАВІАТУРА'], resetKeys: ['Reset keys', 'Сбросить клавиши', 'Скинути клавіші'], resetAll: ['Reset all progress', 'Сбросить весь прогресс', 'Скинути весь прогрес'],
    bkSave: ['Copy progress', 'Скопировать прогресс', 'Скопіювати прогрес'], bkSaveSub: ['code to the clipboard', 'код в буфер обмена', 'код у буфер обміну'],
    bkLoad: ['Restore progress', 'Восстановить прогресс', 'Відновити прогрес'], bkLoadSub: ['from a copied code', 'из скопированного кода', 'зі скопійованого коду'],
    bkCopied: ['Progress code copied — keep it in Notes', 'Код прогресса скопирован — сохрани его в Заметках', 'Код прогресу скопійовано — збережи його в Нотатках'],
    bkPaste: ['Paste the progress code', 'Вставь код прогресса', 'Встав код прогресу'], bkDone: ['Progress restored', 'Прогресс восстановлен', 'Прогрес відновлено'],
    bkBad: ['Not a KUMITE ’88 progress code', 'Это не код прогресса KUMITE ’88', 'Це не код прогресу KUMITE ’88'],
    bkSure: ['Replace the progress on this device?', 'Заменить прогресс на этом устройстве?', 'Замінити прогрес на цьому пристрої?'], sure: ['Are you sure?', 'Точно?', 'Точно?'], yes: ['YES', 'ДА', 'ТАК'], no: ['NO', 'НЕТ', 'НІ'],
    gamepad: ['Gamepad: stick/D-pad move · X punch · A kick · Y block · B dodge · right stick = 1984 attack stick · START pause', 'Геймпад: стик/крестовина — движение · X рука · A нога · Y блок · B уклон · правый стик — атаки как в 1984 · START пауза', 'Геймпад: стік/хрестовина — рух · X рука · A нога · Y блок · B ухил · правий стік — атаки як у 1984 · START пауза'],
    saved: ['All data is stored only on this device.', 'Все данные хранятся только на этом устройстве.', 'Усі дані зберігаються лише на цьому пристрої.'],
    rotate: ['Turn your phone sideways', 'Поверни телефон горизонтально', 'Поверни телефон горизонтально'],
    offlineReady: ['Ready to play offline', 'Готово к игре без интернета', 'Готово до гри без інтернету'], updated: ['Updated to', 'Обновлено до', 'Оновлено до'],
    loading: ['LOADING', 'ЗАГРУЗКА', 'ЗАВАНТАЖЕННЯ'], vs: ['VS', 'VS', 'VS'], tapCont: ['TAP TO CONTINUE', 'НАЖМИ, ЧТОБЫ ПРОДОЛЖИТЬ', 'ТОРКНИСЬ, ЩОБ ПРОДОВЖИТИ'],
    finalTitle: ['THE FINAL', 'ФИНАЛ', 'ФІНАЛ'], semi: ['SEMI-FINAL', 'ПОЛУФИНАЛ', 'ПІВФІНАЛ'], quarter: ['QUARTER-FINAL', 'ЧЕТВЕРТЬФИНАЛ', 'ЧВЕРТЬФІНАЛ'], elim: ['ELIMINATION', 'ОТБОРОЧНЫЙ', 'ВІДБІРКОВИЙ'],
    bracket: ['TOURNAMENT BRACKET', 'ТУРНИРНАЯ СЕТКА', 'ТУРНІРНА СІТКА'],
    hiscore: ['HI-SCORE', 'РЕКОРД', 'РЕКОРД']
  };
  // achievements: id -> [name], [desc]
  const ACH = {
    first: [['First step', 'Первый шаг', 'Перший крок'], ['Win your first bout', 'Выиграй первый бой', 'Виграй перший бій']],
    clean: [['Two ippons', 'Два иппона', 'Два іппони'], ['Win a sport bout 2:0 with full points', 'Выиграй спортивный бой 2:0 полными очками', 'Виграй спортивний бій 2:0 повними очками']],
    perfect: [['Untouched', 'Нетронутый', 'Недоторканий'], ['Win without taking a hit', 'Победи, не пропустив ни одного удара', 'Переможи, не пропустивши жодного удару']],
    counter5: [['Counter artist', 'Мастер контратаки', 'Майстер контратаки'], ['5 counter hits in one fight', '5 контрударов в одном бою', '5 контрударів в одному бою']],
    feint3: [['Sly fox', 'Хитрый лис', 'Хитрий лис'], ['Land 3 hits right after a feint in one fight', '3 попадания сразу после финта в одном бою', '3 влучання одразу після фінту в одному бою']],
    combo3: [['Chain', 'Связка', 'Зв’язка'], ['Land a 3-hit combo', 'Проведи связку из 3 ударов', 'Проведи зв’язку з 3 ударів']],
    combo5: [['Storm', 'Буря', 'Буря'], ['Land a 5-hit combo', 'Проведи связку из 5 ударов', 'Проведи зв’язку з 5 ударів']],
    surv5: [['Enduring', 'Выносливый', 'Витривалий'], ['Win 5 in a row in Survival', '5 побед подряд в Выживании', '5 перемог поспіль у Виживанні']],
    surv10: [['Unbreakable', 'Несгибаемый', 'Незламний'], ['Win 10 in a row in Survival', '10 побед подряд в Выживании', '10 перемог поспіль у Виживанні']],
    arcade: [['Cabinet champion', 'Чемпион автомата', 'Чемпіон автомата'], ['Clear Arcade mode', 'Пройди Аркаду', 'Пройди Аркаду']],
    onecoin: [['One coin', 'Одна монета', 'Одна монета'], ['Clear Arcade without continuing', 'Пройди Аркаду без продолжений', 'Пройди Аркаду без продовжень']],
    kumite: [['Kumite champion', 'Чемпион Кумитэ', 'Чемпіон Куміте'], ['Win the tournament', 'Выиграй турнир', 'Виграй турнір']],
    legend: [['Living legend', 'Живая легенда', 'Жива легенда'], ['Win the tournament on Legend', 'Выиграй турнир на сложности Легенда', 'Виграй турнір на складності Легенда']],
    lessons: [['Dojo student', 'Ученик додзё', 'Учень додзьо'], ['Complete all lessons', 'Пройди все уроки', 'Пройди всі уроки']],
    calm: [['Empty mind', 'Пустой разум', 'Порожній розум'], ['Spend 10 minutes in Mokuso', 'Проведи 10 минут в Дзен', 'Проведи 10 хвилин у Дзен']],
    black: [['Black belt', 'Чёрный пояс', 'Чорний пояс'], ['Reach the black belt', 'Получи чёрный пояс', 'Отримай чорний пояс']],
    edge: [['By a hair', 'На волоске', 'На волосині'], ['Win a Kumite fight with under 10% health', 'Победи в Кумитэ, имея меньше 10% здоровья', 'Переможи в Куміте, маючи менше 10% здоров’я']],
    friends: [['Friendly duel', 'Дружеский поединок', 'Дружній поєдинок'], ['Play a Versus match', 'Сыграй дуэль', 'Зіграй дуель']],
    wall: [['Iron wall', 'Железная стена', 'Залізна стіна'], ['Parry 10 attacks in total', 'Парируй 10 атак всего', 'Парируй 10 атак загалом']],
    whirl: [['Whirlwind', 'Смерч', 'Смерч'], ['Finish a fight with a spinning back kick', 'Заверши бой ударом с разворота', 'Заверши бій ударом з розвороту']],
    bonus: [['Potter’s nightmare', 'Кошмар гончара', 'Жах гончаря'], ['Break every pot in a bonus stage', 'Разбей все кувшины в бонус-этапе', 'Розбий усі глечики в бонус-етапі']]
  };
  const COUNTRY = { JP: ['Japan', 'Япония', 'Японія'], US: ['USA', 'США', 'США'], KR: ['Korea', 'Корея', 'Корея'], CN: ['China', 'Китай', 'Китай'], TH: ['Thailand', 'Таиланд', 'Таїланд'], FR: ['France', 'Франция', 'Франція'], BR: ['Brasil', 'Бразилия', 'Бразилія'] };
  const BIO = {
    kai: [['Karate · balanced', 'Карате · универсал', 'Карате · універсал'], ['A quiet student who came to Hong Kong with one bag and one goal.', 'Тихий ученик, приехавший в Гонконг с одной сумкой и одной целью.', 'Тихий учень, що приїхав до Гонконгу з однією сумкою й однією метою.']],
    malone: [['Street brawler · aggressive', 'Уличный боец · агрессор', 'Вуличний боєць · агресор'], ['Never steps back. Never.', 'Никогда не отступает. Никогда.', 'Ніколи не відступає. Ніколи.']],
    mori: [['Karate · counter-fighter', 'Карате · контратакующий', 'Карате · контратакувальник'], ['Waits for your mistake as if he had all night.', 'Ждёт твоей ошибки так, будто у него вся ночь впереди.', 'Чекає на твою помилку так, ніби має цілу ніч.']],
    sungho: [['Taekwondo · fast technician', 'Тхэквондо · быстрый техник', 'Тхеквондо · швидкий технік'], ['His feet arrive before you see them leave.', 'Его ноги прилетают раньше, чем видишь замах.', 'Його ноги прилітають раніше, ніж бачиш замах.']],
    oyama: [['Kyokushin · heavy power', 'Кёкусин · тяжёлая мощь', 'Кьокушин · важка міць'], ['Slow as a mountain. Just as hard to move.', 'Медленный, как гора. И так же непоколебим.', 'Повільний, як гора. І так само непохитний.']],
    lin: [['Wing chun · defensive master', 'Винчунь · мастер защиты', 'Вінчунь · майстер захисту'], ['Every attack you throw becomes his.', 'Каждая твоя атака становится его атакой.', 'Кожна твоя атака стає його атакою.']],
    tiago: [['Capoeira · acrobat', 'Капоэйра · акробат', 'Капоейра · акробат'], ['He fights like he dances. You notice the music only when it stops.', 'Дерётся так, будто танцует. Музыку замечаешь, только когда она смолкает.', 'Б’ється так, ніби танцює. Музику помічаєш, лише коли вона змовкає.']],
    krit: [['Muay thai · unpredictable', 'Муай-тай · непредсказуемый', 'Муай-тай · непередбачуваний'], ['Even he does not know what comes next.', 'Даже он не знает, что сделает дальше.', 'Навіть він не знає, що зробить далі.']],
    moreau: [['Karate · seasoned champion', 'Карате · опытный чемпион', 'Карате · досвідчений чемпіон'], ['Three tournaments. Three titles. Reads opponents like a book.', 'Три турнира. Три титула. Читает соперников как книгу.', 'Три турніри. Три титули. Читає суперників як книжку.']],
    han: [['Iron mountain · Kumite master', 'Железная гора · мастер Кумитэ', 'Залізна гора · майстер Куміте'], ['Undefeated in the underground. Learns you while he fights you.', 'Непобеждённый в подполье. Изучает тебя прямо в бою.', 'Непереможений у підпіллі. Вивчає тебе прямо в бою.']]
  };
  const ARENA = {
    dojo: ['Blue dojo', 'Синее додзё', 'Синє додзьо'], garden: ['Japanese garden', 'Японский сад', 'Японський сад'], temple: ['Mountain monastery', 'Монастырь в горах', 'Монастир у горах'],
    hk: ['Hong Kong night', 'Ночной Гонконг', 'Нічний Гонконг'], pit: ['Underground pit', 'Подпольная арена', 'Підпільна арена'], dawn: ['Dojo at dawn', 'Додзё на рассвете', 'Додзьо на світанку'], final: ['Final arena', 'Финальная арена', 'Фінальна арена']
  };
  // original aphorisms for Mokuso mode
  const WISDOM = [
    ['The strike you did not throw also teaches.', 'Удар, который ты не нанёс, тоже учит.', 'Удар, якого ти не завдав, теж навчає.'],
    ['Breathe out before the storm, not after it.', 'Выдыхай перед бурей, а не после неё.', 'Видихай перед бурею, а не після неї.'],
    ['Distance is the first technique.', 'Дистанция — первая техника.', 'Дистанція — перша техніка.'],
    ['A calm mind sees the kick before the knee rises.', 'Спокойный ум видит удар раньше, чем поднимется колено.', 'Спокійний розум бачить удар раніше, ніж підніметься коліно.'],
    ['Repeat the simple thing until it is no longer simple.', 'Повторяй простое, пока оно не перестанет быть простым.', 'Повторюй просте, доки воно не перестане бути простим.'],
    ['The mat remembers every fall. So should you.', 'Татами помнит каждое падение. Помни и ты.', 'Татамі пам’ятає кожне падіння. Пам’ятай і ти.'],
    ['Victory is quiet. Pride is loud.', 'Победа тиха. Гордыня громка.', 'Перемога тиха. Гординя гучна.'],
    ['Bow to the one who tests you.', 'Поклонись тому, кто тебя испытывает.', 'Вклонися тому, хто тебе випробовує.']
  ];
  const ENDING = [
    ['The last bell fades over the harbour.', 'Последний гонг стихает над гаванью.', 'Останній гонг стихає над гаванню.'],
    ['Eight masters bowed to you tonight.', 'Восемь мастеров поклонились тебе этой ночью.', 'Вісім майстрів уклонилися тобі цієї ночі.'],
    ['Han Tieshan rises, and bows the lowest of all.', 'Хань Тешань поднимается — и кланяется ниже всех.', 'Хань Тєшань підводиться — і вклоняється найнижче.'],
    ['The title is yours. The way goes on.', 'Титул твой. Путь продолжается.', 'Титул твій. Шлях триває.'],
    ['KUMITE ’88 — WAY OF THE WARRIOR', 'KUMITE ’88 — ПУТЬ ВОИНА', 'KUMITE ’88 — ШЛЯХ ВОЇНА'],
    ['Thank you for playing.', 'Спасибо за игру.', 'Дякуємо за гру.']
  ];

  const LANGS = ['en', 'ru', 'uk'];
  const L = { lang: 'en', i: 0 };
  function detect() { const n = (navigator.language || 'en').toLowerCase(); return n.startsWith('uk') ? 'uk' : (n.startsWith('ru') || n.startsWith('be')) ? 'ru' : 'en'; }
  function set(l) { L.lang = LANGS.includes(l) ? l : 'en'; L.i = LANGS.indexOf(L.lang); document.documentElement.lang = L.lang; }
  function t(k, vars) { const e = T[k]; let s = e ? (e[L.i] || e[0]) : k; if (vars) for (const v in vars) s = s.replace('{' + v + '}', vars[v]); return s; }
  const pick = a => a ? (a[L.i] || a[0]) : '';
  Object.assign(L, { T, ACH, COUNTRY, BIO, ARENA, WISDOM, ENDING, LANGS, detect, set, t, pick,
    ach: id => ({ name: pick(ACH[id][0]), desc: pick(ACH[id][1]) }), arena: id => pick(ARENA[id]), country: c => pick(COUNTRY[c]), bio: id => ({ style: pick(BIO[id][0]), line: pick(BIO[id][1]) }) });
  K.L = L;
})(window.K88 = window.K88 || {});
