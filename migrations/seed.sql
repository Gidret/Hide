SET NAMES utf8mb4;

-- 1. Категории и разделы сайдбара
INSERT IGNORE INTO categories (id, group_key, group_name, name, slug, icon, rules_text, sort_order) VALUES
  (1,  'main',     'Основная категория',    'Халява',               'halyava',            'gift',     'Публикуйте только реальные бесплатные раздачи, промокоды и акции. Запрещён реферальный спам без описания.', 1),
  (2,  'main',     'Основная категория',    'Торговля',             'trade',              'bag',      'Обязательно указывайте цену, происхождение товара, гарантии и согласие на работу через гаранта форума.', 2),
  (3,  'main',     'Основная категория',    'Работа и услуги',      'services',           'briefcase','Чётко формулируйте ТЗ или перечень услуг, сроки выполнения и вилку оплаты.', 3),
  (4,  'main',     'Основная категория',    'Арбитраж',             'arbitrage',          'scale',    'При создании претензии прикладывайте скриншоты переписки, чеки переводов и профиль ответчика.', 4),
  (5,  'thematic', 'Тематическая категория','Тематические вопросы', 'questions',          'help',     'Задавайте конкретные вопросы с описанием контекста и того, что уже пробовали сделать.', 5),
  (6,  'thematic', 'Тематическая категория','Статьи',               'articles',           'article',  'Авторские и переведённые материалы должны быть оформлены структурно и нести практическую ценность.', 6),
  (7,  'thematic', 'Тематическая категория','Софт',                 'software',           'wrench',   'При публикации программ обязательно прикладывайте ссылку на исходники или отчёт проверки.', 7),
  (8,  'gaming',   'Игровая категория',     'PUBG',                 'pubg',               'pubg',     'Новости патчей, сборки, настройки и поиск тиммейтов по PUBG.', 8),
  (9,  'gaming',   'Игровая категория',     'Counter-Strike 2',     'cs2',                'cs2',      'Гайды, конфиги, разборы карт, экономика и обновления CS2.', 9),
  (10, 'gaming',   'Игровая категория',     'Dota 2',               'dota2',              'dota2',    'Разборы патчей, метовые сборки, реплеи и аналитика турниров Dota 2.', 10),
  (11, 'gaming',   'Игровая категория',     'Fortnite',             'fortnite',           'fortnite', 'Обновления сезонов, карты творческого режима и гайды по Fortnite.', 11),
  (12, 'gaming',   'Игровая категория',     'Valorant',             'valorant',           'valorant', 'Лайнапы агентов, экономика раундов и обновления Valorant.', 12),
  (13, 'gaming',   'Игровая категория',     'miHoYo',               'mihoyo',             'mihoyo',   'Билды персонажей, промокоды и гайды по играм HoYoverse.', 13),
  (14, 'gaming',   'Игровая категория',     'Survival игры',        'survival',           'survival', 'Rust, DayZ, ARK, Minecraft и другие выживалки.', 14),
  (15, 'gaming',   'Игровая категория',     'Остальные игры',       'other-games',        'dots',     'Обсуждение игр, не вошедших в отдельные разделы.', 15),
  (16, 'general',  'Общая категория',       'Оффтопик',             'offtopic',           'spark',    'Свободное общение на любые темы в рамках общих правил форума.', 16),
  (17, 'general',  'Общая категория',       'Компьютеры',           'computers',          'monitor',  'Подбор комплектующих, разгон, диагностика и периферия.', 17),
  (18, 'general',  'Общая категория',       'Телефоны',             'phones',             'phone',    'Смартфоны, прошивки, мобильный софт и обзоры устройств.', 18),
  (19, 'general',  'Общая категория',       'Веб-разработка',       'web-dev',            'web',      'Frontend, Backend, вёрстка, API и архитектура веб-приложений.', 19),
  (20, 'general',  'Общая категория',       'Программирование',     'programming',        'code',     'Алгоритмы, Go, Python, Rust, базы данных и системный дизайн.', 20),
  (21, 'general',  'Общая категория',       'Графика',              'graphics',           'palette',  'UI/UX-дизайн, иллюстрации, Figma, 3D и тёмные темы.', 21),
  (22, 'general',  'Общая категория',       'Жизнь форума',         'forum-life',         'heart',    'Обновления площадки, конкурсы и предложения по развитию Hide.', 22),
  (23, 'general',  'Общая категория',       'Тестовый раздел',      'test',               'hand',     'Песочница для проверки оформления BBCode и спойлеров.', 23);

-- 2. Пользователи (пароль у всех демо-аккаунтов: password123)
INSERT IGNORE INTO users (id, username, email, password_hash, display_name, role_badge, bio, location, website_url, avatar_url, last_seen_at, created_at) VALUES
  (1, 'mrlarp',      'mrlarp@hide.dev',      '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'mrlarp',      'Автор',     'Фронтенд-разработчик. Пишу про SCSS, архитектуру интерфейсов и всё, что ускоряет сборку.', 'Москва', 'https://github.com/mrlarp', 'img/avatar-default.svg', NOW(3), DATE_SUB(NOW(3), INTERVAL 240 DAY)),
  (2, 'aimlock_228', 'aimlock@hide.dev',     '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'aimlock_228', 'Проверен',  'Играю в CS с 1.6. Разбираю демки, смоки и раскладки.', 'Санкт-Петербург', '', 'img/avatar-default.svg', DATE_SUB(NOW(3), INTERVAL 2 MINUTE), DATE_SUB(NOW(3), INTERVAL 180 DAY)),
  (3, 'skintrader',  'skintrader@hide.dev',  '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'skintrader',  'Эксперт',   'Торговля скинами, гарант-сделки, разбор схем защиты от скама.', 'Екатеринбург', '', 'img/avatar-default.svg', DATE_SUB(NOW(3), INTERVAL 40 MINUTE), DATE_SUB(NOW(3), INTERVAL 210 DAY)),
  (4, 'trade_guru',  'tradeguru@hide.dev',   '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'trade_guru',  'Модератор', 'Помогаю не потерять деньги на сделках и разбираю мету Dota 2.', 'Казань', '', 'img/avatar-default.svg', NOW(3), DATE_SUB(NOW(3), INTERVAL 300 DAY)),
  (5, 'baxdro',      'baxdro@hide.dev',      '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'baxdro',      'Проверен',  'Делаю быстрые и понятные сайты и веб-приложения, от первого наброска до запуска.', 'Минск', 'https://baxdro.tech', 'img/avatar-default.svg', NOW(3), DATE_SUB(NOW(3), INTERVAL 120 DAY)),
  (6, 'kiber_kot',   'kiberkot@hide.dev',    '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'kiber_kot',   'Эксперт',   'Дизайн-системы, тёмные темы и слишком много CSS.', 'Новосибирск', '', 'img/avatar-default.svg', NOW(3), DATE_SUB(NOW(3), INTERVAL 150 DAY)),
  (7, 'user_dev33c', 'dev33c@hide.dev',      '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'user_dev33c', 'Автор',     'Бэкенд на Go и MySQL. Люблю быстрые сервисы без лишней магии.', 'Москва', '', 'img/avatar-default.svg', DATE_SUB(NOW(3), INTERVAL 15 MINUTE), DATE_SUB(NOW(3), INTERVAL 90 DAY)),
  (8, 'night_coder', 'night@hide.dev',       '$2a$10$6S1OYGeQr4ya3cOqp/aHmuZiMstr340N7dgO5R5LYfVEfx4kIQ6aq', 'night_coder', '',          'Ночные коммиты, доступность интерфейсов и утренние рефакторинги.', '', '', 'img/avatar-default.svg', DATE_SUB(NOW(3), INTERVAL 2 HOUR), DATE_SUB(NOW(3), INTERVAL 60 DAY));

-- 3. Подписки между пользователями
INSERT IGNORE INTO subscriptions (follower_id, following_id, created_at) VALUES
  (2, 1, DATE_SUB(NOW(3), INTERVAL 20 DAY)),
  (1, 2, DATE_SUB(NOW(3), INTERVAL 19 DAY)),
  (3, 1, DATE_SUB(NOW(3), INTERVAL 15 DAY)),
  (6, 1, DATE_SUB(NOW(3), INTERVAL 12 DAY)),
  (1, 6, DATE_SUB(NOW(3), INTERVAL 11 DAY)),
  (7, 1, DATE_SUB(NOW(3), INTERVAL 8 DAY)),
  (1, 7, DATE_SUB(NOW(3), INTERVAL 7 DAY)),
  (8, 1, DATE_SUB(NOW(3), INTERVAL 4 DAY));

-- 4. Темы (статьи)
INSERT IGNORE INTO threads (
  id, author_id, category_id, title, content, tags, status, published_at,
  notify_subscribers, hide_contacts, allow_personal_request, is_pinned,
  views_count, likes_count, comments_count, reposts_count, bumped_at, created_at
) VALUES
  (
    1, 5, 19,
    'Оцените мой сайт-визитку',
    'Собрал себе визитку за пару вечеров. Хочу услышать честно: что цепляет, а что мешает.\n\n[b]Что внутри:[/b] один экран, тёмная тема, форма заявки и калькулятор сроков. Всё на чистом стеке и бэкенде на Go.\n\n[quote]Главная задача — чтобы человек за 10 секунд понял, чем я занимаюсь, и написал мне.[/quote]\n\nСмущает первый экран: кажется, заголовок съедает слишком много места, а кнопки теряются. Что бы вы поменяли?\n\n[spoiler]Технические детали: Lighthouse 99/100, шрифт Inter + Montserrat, размер CSS всего 14 КБ в gzip.[/spoiler]',
    JSON_ARRAY('портфолио', 'вёрстка', 'дизайн', 'визитка'),
    'published', DATE_SUB(NOW(3), INTERVAL 3 DAY),
    1, 0, 1, 1,
    230, 3, 4, 1, DATE_SUB(NOW(3), INTERVAL 1 HOUR), DATE_SUB(NOW(3), INTERVAL 3 DAY)
  ),
  (
    2, 1, 19,
    'Как устроена архитектура форума и мини-блога Hide',
    'Краткий обзор разделов ленты, карточек публикаций, системы уведомлений, уникальных просмотров и личного кабинета пользователя.\n\n[b]Стек:[/b] фронтенд на модульном JS + SCSS и бэкенд на Go (Clean Architecture) с MySQL 8.0.\n\n[code]GET /api/threads?sort=popular&category=web-dev&page=1[/code]\n\n[spoiler]Для защиты от накрутки просмотров используется 24-часовое окно в таблице thread_views и отдельный кэш recent_views для истории.[/spoiler]',
    JSON_ARRAY('архитектура', 'golang', 'mysql'),
    'published', DATE_SUB(NOW(3), INTERVAL 2 DAY),
    1, 0, 1, 0,
    410, 4, 1, 2, DATE_SUB(NOW(3), INTERVAL 2 HOUR), DATE_SUB(NOW(3), INTERVAL 2 DAY)
  ),
  (
    3, 2, 9,
    'Гайд по Counter-Strike 2: раскладки, экономика и тактики',
    'Свежий разбор смоков на Mirage и Anubis, тайминги пиков и экономика пистолетных раундов после последнего патча.\n\n[list=1]\n[*]Не форсите второй раунд без понимания экономики соперника.\n[*]Используйте инста-смоки с респауна для быстрого контроля мида.\n[*]Настраивайте бинд на прыжок и сброс гранаты единообразно.\n[/list]\n\n[spoiler]Конфиг и бинды выдам под хайдом — можно запросить личный.[/spoiler]',
    JSON_ARRAY('cs2', 'гайд', 'mirage', 'тактики'),
    'published', DATE_SUB(NOW(3), INTERVAL 36 HOUR),
    1, 0, 1, 0,
    96, 2, 1, 0, DATE_SUB(NOW(3), INTERVAL 40 MINUTE), DATE_SUB(NOW(3), INTERVAL 36 HOUR)
  ),
  (
    4, 3, 2,
    'Торговля скинами — как не попасть на скам',
    'Проверка гаранта, красные флаги в переписке и безопасные сделки через посредников форума.\n\n[quote]Никогда не переходите в «личный Telegram гаранта» по чужой ссылке — всегда сверяйте ID и никнейм на форуме.[/quote]\n\n[spoiler]Чек-лист перед сделкой: сверка даты регистрации, проверка репутации в арбитраже, подтверждение в ЛС на сайте.[/spoiler]',
    JSON_ARRAY('торговля', 'безопасность', 'гарант'),
    'published', DATE_SUB(NOW(3), INTERVAL 5 DAY),
    1, 0, 1, 0,
    2410, 3, 1, 2, DATE_SUB(NOW(3), INTERVAL 5 HOUR), DATE_SUB(NOW(3), INTERVAL 5 DAY)
  ),
  (
    5, 4, 10,
    'Dota 2: патч 7.38 — разбор ключевых изменений',
    'Что поменялось в экономике линий, какие герои вернулись в мету и почему саппортам стало заметно проще выходить в ключевые слоты.\n\n[b]Главное:[/b] переработан баланс нейтральных предметов и тайминги рун мудрости.',
    JSON_ARRAY('dota2', 'патч', 'мета'),
    'published', DATE_SUB(NOW(3), INTERVAL 4 DAY),
    1, 0, 0, 0,
    5320, 4, 1, 1, DATE_SUB(NOW(3), INTERVAL 18 HOUR), DATE_SUB(NOW(3), INTERVAL 4 DAY)
  ),
  (
    6, 1, 20,
    'Оптимизация MySQL: составные индексы и транзакции под нагрузкой',
    'Составные индексы, покрывающие запросы и атомарный пересчёт счётчиков лайков и комментариев без гонок данных.\n\n[code]SELECT id, title FROM threads WHERE status = ''published'' ORDER BY bumped_at DESC LIMIT 10;[/code]',
    JSON_ARRAY('mysql', 'индексы', 'backend'),
    'published', DATE_SUB(NOW(3), INTERVAL 7 DAY),
    1, 0, 1, 0,
    1890, 2, 0, 1, DATE_SUB(NOW(3), INTERVAL 7 DAY), DATE_SUB(NOW(3), INTERVAL 7 DAY)
  ),
  (
    7, 6, 21,
    'Тёмная тема без выжженных глаз: контраст и глубина в CSS',
    'Как собрать палитру из семи оттенков, чтобы текст легко читался, а зелёные акценты не спорили с карточками и поповерами.',
    JSON_ARRAY('css', 'ui', 'дизайн'),
    'published', DATE_SUB(NOW(3), INTERVAL 6 DAY),
    1, 0, 0, 0,
    1420, 2, 0, 1, DATE_SUB(NOW(3), INTERVAL 6 DAY), DATE_SUB(NOW(3), INTERVAL 6 DAY)
  );

INSERT IGNORE INTO thread_tags (thread_id, tag) VALUES
  (1, 'портфолио'), (1, 'вёрстка'), (1, 'дизайн'), (1, 'визитка'),
  (2, 'архитектура'), (2, 'golang'), (2, 'mysql'),
  (3, 'cs2'), (3, 'гайд'), (3, 'mirage'), (3, 'тактики'),
  (4, 'торговля'), (4, 'безопасность'), (4, 'гарант'),
  (5, 'dota2'), (5, 'патч'), (5, 'мета'),
  (6, 'mysql'), (6, 'индексы'), (6, 'backend'),
  (7, 'css'), (7, 'ui'), (7, 'дизайн');

-- 5. Комментарии
INSERT IGNORE INTO comments (id, thread_id, user_id, parent_id, content, likes_count, created_at) VALUES
  (1, 1, 7, NULL, 'Разберу по пунктам:\n[list=1]\n[*]На 1366×768 кнопки слегка уходят вниз.\n[*]Хороший контраст тёмной темы.\n[*]Добавь фавиконку и OpenGraph-превью.\n[/list]', 4, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (2, 1, 6, NULL, 'По визуалу: палитра приятная. [quote]Если всё кричит — не слышно ничего.[/quote] Оставь один главный зелёный акцент на целевой кнопке.', 3, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (3, 1, 5, 2, '[quote=kiber_kot]Оставь один главный зелёный акцент на целевой кнопке.[/quote]\nПринято, поправлю в следующем коммите.', 2, DATE_SUB(NOW(3), INTERVAL 18 HOUR)),
  (4, 1, 8, NULL, 'Добавь уважение к [code]@media (prefers-reduced-motion: reduce)[/code] и проверь фокус-кольца с клавиатуры.', 5, DATE_SUB(NOW(3), INTERVAL 1 HOUR)),
  (5, 2, 7, NULL, 'Отличная база на чистом стеке — удобно расширять API и добавлять новые модули.', 2, DATE_SUB(NOW(3), INTERVAL 2 HOUR)),
  (6, 3, 1, NULL, 'Раскладки топ, сохранил себе в закладки.', 1, DATE_SUB(NOW(3), INTERVAL 40 MINUTE)),
  (7, 4, 4, NULL, 'Гарант с форума — единственный надёжный вариант для крупных сделок.', 3, DATE_SUB(NOW(3), INTERVAL 5 HOUR)),
  (8, 5, 2, NULL, 'Саппортам в этом патче реально стало дышать легче.', 2, DATE_SUB(NOW(3), INTERVAL 18 HOUR));

-- 6. Лайки, репосты, закладки, подписки на темы
INSERT IGNORE INTO thread_likes (user_id, thread_id, created_at) VALUES
  (1, 1, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (6, 1, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (7, 1, DATE_SUB(NOW(3), INTERVAL 12 HOUR)),
  (2, 2, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (3, 2, DATE_SUB(NOW(3), INTERVAL 20 HOUR)),
  (6, 2, DATE_SUB(NOW(3), INTERVAL 10 HOUR)),
  (7, 2, DATE_SUB(NOW(3), INTERVAL 5 HOUR)),
  (1, 3, DATE_SUB(NOW(3), INTERVAL 18 MINUTE)),
  (4, 3, DATE_SUB(NOW(3), INTERVAL 10 MINUTE)),
  (1, 4, DATE_SUB(NOW(3), INTERVAL 3 DAY)),
  (2, 4, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (4, 4, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (1, 5, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (2, 5, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (3, 5, DATE_SUB(NOW(3), INTERVAL 15 HOUR)),
  (6, 5, DATE_SUB(NOW(3), INTERVAL 8 HOUR)),
  (6, 6, DATE_SUB(NOW(3), INTERVAL 4 DAY)),
  (7, 6, DATE_SUB(NOW(3), INTERVAL 3 DAY)),
  (1, 7, DATE_SUB(NOW(3), INTERVAL 3 DAY)),
  (8, 7, DATE_SUB(NOW(3), INTERVAL 2 DAY));

INSERT IGNORE INTO thread_reposts (user_id, thread_id, created_at) VALUES
  (6, 1, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (2, 2, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (7, 2, DATE_SUB(NOW(3), INTERVAL 8 HOUR)),
  (1, 4, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (4, 4, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (1, 5, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (7, 6, DATE_SUB(NOW(3), INTERVAL 2 DAY)),
  (1, 7, DATE_SUB(NOW(3), INTERVAL 2 DAY));

INSERT IGNORE INTO bookmarks (user_id, thread_id, created_at) VALUES
  (1, 1, DATE_SUB(NOW(3), INTERVAL 1 DAY)),
  (1, 3, DATE_SUB(NOW(3), INTERVAL 18 MINUTE)),
  (1, 4, DATE_SUB(NOW(3), INTERVAL 2 DAY));

INSERT IGNORE INTO thread_subscriptions (user_id, thread_id) VALUES
  (1, 2), (5, 1), (2, 3), (3, 4), (4, 5);

-- 7. Уведомления для пользователя mrlarp (id=1)
INSERT IGNORE INTO notifications (id, user_id, actor_id, type, entity_id, comment_id, snippet, is_read, created_at) VALUES
  (1, 1, 7, 'comment', 2, 5, 'Отличная база на чистом стеке — удобно расширять API и добавлять новые модули.', 0, DATE_SUB(NOW(3), INTERVAL 2 HOUR)),
  (2, 1, 2, 'like',    2, NULL, '', 0, DATE_SUB(NOW(3), INTERVAL 90 MINUTE)),
  (3, 1, 7, 'repost',  2, NULL, '', 0, DATE_SUB(NOW(3), INTERVAL 45 MINUTE)),
  (4, 1, 8, 'follow',  8, NULL, '', 0, DATE_SUB(NOW(3), INTERVAL 30 MINUTE)),
  (5, 1, 6, 'like',    6, NULL, '', 1, DATE_SUB(NOW(3), INTERVAL 1 DAY));
