// Добірка з відкритих матеріалів офіційного сайту коледжу.
const stories = [
  {
    "sector": "sports",
    "id": "stadium",
    "date": "30.09.2026",
    "title": "Змагання на центральному стадіоні",
    "summary": "Команда коледжу посіла друге місце в загальному заліку змагань до Дня захисників і захисниць України.",
    "url": "https://uatk.ck.ua/2026/09/30/%D1%81%D0%B8%D0%BB%D0%B0-%D0%B2%D0%BE%D0%BB%D1%8F-%D1%82%D0%B0-%D0%BF%D0%B5%D1%80%D0%B5%D0%BC%D0%BE%D0%B3%D0%B8-%D0%BD%D0%B0%D1%88%D1%96-%D1%81%D0%BF%D0%BE%D1%80%D1%82%D1%81%D0%BC%D0%B5%D0%BD%D0%B8/",
    "photo": "assets/college/stadium.jpg"
  },
  {
    "sector": "sports",
    "id": "chess",
    "date": "11.09.2026",
    "title": "Шахи й шашки серед першокурсників",
    "summary": "У змаганнях до Дня фізичної культури і спорту взяли участь 23 студенти. Результати опублікував коледж.",
    "url": "https://uatk.ck.ua/2026/09/11/%D0%B7%D0%BC%D0%B0%D0%B3%D0%B0%D0%BD%D0%BD%D1%8F-%D0%B7-%D1%88%D0%B0%D1%85%D1%96%D0%B2-%D1%82%D0%B0-%D1%88%D0%B0%D1%88%D0%BE%D0%BA-%D0%B4%D0%BE-%D0%B4%D0%BD%D1%8F-%D1%84%D1%96%D0%B7%D0%B8%D1%87%D0%BD/",
    "photo": "assets/college/chess.jpg"
  },
  {
    "sector": "sports",
    "id": "martial-arts",
    "date": "25.08.2026",
    "title": "Бронза Олега Макаренка",
    "summary": "Студент коледжу здобув бронзову медаль на юніорському чемпіонаті світу зі східних єдиноборств в Абу-Дабі.",
    "url": "https://uatk.ck.ua/2026/08/25/%D0%B2%D1%96%D1%82%D0%B0%D1%94%D0%BC%D0%BE-%D0%B7-%D0%B2%D0%B8%D0%B7%D0%BD%D0%B0%D1%87%D0%BD%D0%B8%D0%BC-%D0%B4%D0%BE%D1%81%D1%8F%D0%B3%D0%BD%D0%B5%D0%BD%D0%BD%D1%8F%D0%BC/",
    "photo": "assets/college/martial-arts.jpg"
  },
  {
    "sector": "study",
    "id": "fincup",
    "date": "12.11.2026",
    "title": "Команда коледжу на FinCup 2026",
    "summary": "Студенти економічного відділення взяли участь у першому етапі всеукраїнського турніру з фінансової грамотності.",
    "url": "https://uatk.ck.ua/2026/11/12/%D0%B2%D1%96%D0%B4-%D0%B7%D0%BD%D0%B0%D0%BD%D1%8C-%D0%B4%D0%BE-%D1%84%D1%96%D0%BD%D0%B0%D0%BD%D1%81%D0%BE%D0%B2%D0%B8%D1%85-%D1%80%D1%96%D1%88%D0%B5%D0%BD%D1%8C-%D0%BA%D0%BE%D0%BC%D0%B0%D0%BD%D0%B4/",
    "photo": "assets/college/fincup.jpg"
  },
  {
    "sector": "culture",
    "id": "shevchenko",
    "date": "07.03.2026",
    "title": "Творчі здобутки на Шевченківському конкурсі",
    "summary": "Коледж розповів про виступи студентів на конкурсі «Тарас Шевченко – геній слова, образу, думки».",
    "url": "https://uatk.ck.ua/2026/03/07/%D1%82%D0%B2%D0%BE%D1%80%D1%87%D1%96-%D0%B7%D0%B4%D0%BE%D0%B1%D1%83%D1%82%D0%BA%D0%B8-%D0%BD%D0%B0%D1%88%D0%B8%D1%85-%D1%81%D1%82%D1%83%D0%B4%D0%B5%D0%BD%D1%82%D1%96%D0%B2-%D0%BD%D0%B0-%D0%BA%D0%BE/",
    "photo": "assets/college/shevchenko.jpg"
  },
  {
    "sector": "information",
    "id": "city-youth",
    "date": "12.10.2026",
    "title": "Студрада на міських молодіжних подіях",
    "summary": "Представники студентської ради долучилися до події, присвяченої новому простору для молодіжних ініціатив в Умані.",
    "url": "https://uatk.ck.ua/2026/10/12/%D1%81%D1%82%D1%83%D0%B4%D0%B5%D0%BD%D1%82%D1%81%D1%8C%D0%BA%D0%B0-%D1%80%D0%B0%D0%B4%D0%B0-%D0%BD%D0%B0%D1%88%D0%BE%D0%B3%D0%BE-%D0%BA%D0%BE%D0%BB%D0%B5%D0%B4%D0%B6%D1%83-%D0%B0%D0%BA%D1%82%D0%B8/",
    "photo": "assets/college/city-youth.jpg"
  },
  {
    "sector": "social",
    "id": "respect",
    "date": "10.12.2026",
    "title": "Що варто знати про насильство",
    "summary": "У межах акції «16 днів проти насильства» зі студентами говорили про особисті кордони, безпеку й підтримку.",
    "url": "https://uatk.ck.ua/2026/12/10/%D0%BD%D0%B0%D1%81%D0%B8%D0%BB%D1%8C%D1%81%D1%82%D0%B2%D0%BE-%D0%BC%D0%B0%D1%94-%D1%80%D1%96%D0%B7%D0%BD%D1%96-%D0%BE%D0%B1%D0%BB%D0%B8%D1%87%D1%87%D1%8F/",
    "photo": "assets/college/respect.jpg"
  },
  {
    "sector": "dorm",
    "id": "dorm-safety",
    "date": "24.03.2026",
    "title": "Зустріч про безпеку в гуртожитку",
    "summary": "Мешканці гуртожитку обговорили з інспектором ювенальної превенції, як запобігати правопорушенням.",
    "url": "https://uatk.ck.ua/2026/03/24/%D0%B1%D0%B5%D0%B7%D0%BF%D0%B5%D1%87%D0%BD%D0%B5-%D1%81%D1%82%D1%83%D0%B4%D0%B5%D0%BD%D1%82%D1%81%D1%8C%D0%BA%D0%B5-%D1%81%D0%B5%D1%80%D0%B5%D0%B4%D0%BE%D0%B2%D0%B8%D1%89%D0%B5-%D1%83-%D0%B3%D1%83/",
    "photo": "assets/college/dorm-safety.jpg"
  },
  {
    "sector": "college-news",
    "id": "students-day",
    "date": "17.11.2026",
    "title": "День студента в коледжі",
    "summary": "На зустрічі адміністрації зі студентським активом відзначили успіхи в навчанні, творчості, спорті та волонтерстві.",
    "url": "https://uatk.ck.ua/2026/11/17/%D0%B7%D1%96-%D1%81%D0%B2%D1%8F%D1%82%D0%BE%D0%BC-%D0%BC%D0%BE%D0%BB%D0%BE%D0%B4%D1%96-%D0%B5%D0%BD%D0%B5%D1%80%D0%B3%D1%96%D1%97-%D1%82%D0%B0-%D0%B2%D0%B5%D0%BB%D0%B8%D0%BA%D0%B8%D1%85-%D0%B7%D0%B2/",
    "photo": "assets/college/students-day.jpg"
  },
  {
    "sector": "college-news",
    "id": "business-course",
    "date": "15.12.2026",
    "title": "Курс Inside the Business для студентів",
    "summary": "Deloitte Ukraine презентувала студентам курс про роботу великого бізнесу. Подробиці та матеріали — у публікації коледжу.",
    "url": "https://uatk.ck.ua/2026/12/15/%D0%BA%D1%83%D1%80%D1%81-%D0%B4%D0%BB%D1%8F-%D1%81%D1%82%D1%83%D0%B4%D0%B5%D0%BD%D1%82%D1%96%D0%B2-inside-the-business-%D0%B2%D1%96%D0%B4-%D0%BA%D0%BE%D0%BC%D0%BF%D0%B0%D0%BD%D1%96%D1%97-deloitte-ukra/",
    "photo": "assets/college/business-course.jpg"
  }
];

const categories = {
  study: 'Навчання',
  culture: 'Культура',
  sports: 'Спорт',
  information: 'Студентське самоврядування',
  social: 'Соціальні ініціативи',
  dorm: 'Гуртожиток',
  'college-news': 'Новини коледжу'
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function storyCard(story) {
  const card = element('a', 'card college-story');
  card.href = story.url;
  card.target = '_blank';
  card.rel = 'noopener noreferrer';
  card.dataset.category = categories[story.sector];
  const image = element('img');
  image.src = story.photo;
  image.alt = '';
  image.loading = 'lazy';
  if (['martial-arts', 'dorm-safety'].includes(story.id)) image.className = 'college-photo-contain';
  const cover = element('div', 'photo');
  cover.append(image);
  const body = element('div', 'card-body');
  body.append(
    element('div', 'meta', story.date + ' · ' + categories[story.sector]),
    element('h3', '', story.title),
    element('p', '', story.summary),
    element('small', 'college-story-source', 'На сайті коледжу ↗')
  );
  card.append(cover, body);
  return card;
}

export function addCollegeStories(root) {
  let general = root.querySelector('#college-news');
  if (!general) {
    general = element('section', 'wrap section');
    general.id = 'college-news';
    const heading = element('div', 'heading');
    heading.append(element('h2', '', 'Новини коледжу'));
    general.append(heading);
    const first = root.querySelector('#publication-list')?.closest('section') || root.querySelector('.page-hero');
    if (first) first.after(general);
    else root.prepend(general);
  }
  const seen = new Set([...root.querySelectorAll('a[href]')].map(link => link.href.toLowerCase()));
  for (const story of stories) {
    const section = root.querySelector('#' + story.sector);
    const link = new URL(story.url, location.href).href.toLowerCase();
    if (!section || seen.has(link)) continue;
    let grid = [...section.querySelectorAll(':scope > .grid')].find(node => node.querySelector(':scope > a.card'));
    if (!grid) {
      grid = element('div', 'grid');
      const gallery = section.querySelector(':scope > .grid');
      if (gallery) gallery.before(grid);
      else section.append(grid);
    }
    grid.append(storyCard(story));
    section.querySelector('.sector-empty')?.remove();
    seen.add(link);
  }
}

export function addHomeCollegeStories(root) {
  if (root.querySelector('#home-college-news')) return;
  const general = element('section', 'wrap section home-college-news');
  general.id = 'home-college-news';
  const heading = element('div', 'heading');
  const title = element('h2', '', 'З коледжу');
  const all = element('a', 'pill', 'Усі новини ↗');
  all.href = 'life.html#college-news';
  heading.append(title, all);
  const cards = element('div', 'grid');
  const seen = new Set([...root.querySelectorAll('a[href]')].map(link => link.href.toLowerCase()));
  const featured = stories.filter(story => ['college-news', 'social'].includes(story.sector)
    && !seen.has(story.url.toLowerCase()));
  featured.sort((first, second) =>
    second.date.split('.').reverse().join('-').localeCompare(first.date.split('.').reverse().join('-')));
  cards.append(...featured.slice(0, 3).map(storyCard));
  if (!cards.children.length) return;
  general.append(heading, cards);
  const resources = root.querySelector('.quick-links')?.closest('section');
  const insertion = resources || root.querySelector('.hero');
  if (insertion) insertion.after(general);
  else root.prepend(general);
}
