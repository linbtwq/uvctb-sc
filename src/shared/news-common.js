const newsCategories = { news: 'Новина', announcement: 'Оголошення' };

function validNewsRecord(record) {
  return record && typeof record.id === 'string' && /^[a-z0-9-]{1,64}$/.test(record.id)
    && ['news', 'announcement'].includes(record.type)
    && typeof record.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(record.date)
    && ['title', 'summary', 'body'].every(key => typeof record[key] === 'string' && record[key].trim())
    && Array.isArray(record.photos) && record.photos.length <= 8
    && record.photos.every(photo => typeof photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo));
}

function sortNews(records) {
  return [...records].sort((first, second) => Number(Boolean(second.pinned)) - Number(Boolean(first.pinned)) || second.date.localeCompare(first.date));
}

function newsElement(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content) element.textContent = content;
  return element;
}

function newsImage(source, alt = '') {
  const image = document.createElement('img');
  image.src = source;
  image.alt = alt;
  image.loading = 'lazy';
  return image;
}

function newsMeta(record) {
  const [year, month, day] = record.date.split('-');
  return day + '.' + month + '.' + year + ' · ' + newsCategories[record.type] + (record.sector ? ' · ' + record.sector : '');
}

function newsArticle(record) {
  const article = newsElement('article', 'public-article');
  article.append(newsElement('div', 'meta', newsMeta(record)), newsElement('h1', '', record.title));
  article.append(newsElement('p', 'article-summary', record.summary));
  if (record.photos.length) {
    article.append(newsImage(record.photos[0], record.title));
  }
  const text = newsElement('div', 'article-text');
  const marker = '<!--studrada-rich-->';
  if (record.body.startsWith(marker)) {
    import('./rich-editor.js').then(({ richFragment }) => {
      text.replaceChildren(richFragment(record.body.slice(marker.length)));
    }).catch(() => { text.textContent = 'Не вдалося відобразити форматований текст.'; });
  } else {
    record.body.split(/\n\s*\n/).forEach(paragraph => text.append(newsElement('p', '', paragraph)));
  }
  if (typeof record.externalUrl === 'string' && /^https?:\/\//i.test(record.externalUrl)) {
    const link = newsElement('a', 'pill', 'Відкрити матеріал на іншому сайті ↗');
    link.href = record.externalUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    article.append(link);
  }
  article.append(text);
  if (record.photos.length > 1) {
    const gallery = newsElement('div', 'grid two article-gallery');
    record.photos.slice(1).forEach((photo, index) => gallery.append(newsImage(photo, 'Фото ' + (index + 2) + ' · ' + record.title)));
    article.append(gallery);
  }
  return article;
}

function newsCard(record) {
  const size = ['compact','standard','wide'].includes(record.cardSize) ? record.cardSize : 'standard';
  const card = newsElement('a', 'card news-' + size);
  if (record.sector) card.dataset.category = record.sector;
  card.href = 'article.html?id=' + encodeURIComponent(record.id);
  const photo = newsElement('div', 'photo');
  photo.append(record.photos.length ? newsImage(record.photos[0]) : newsElement('div', 'art', '✳'));
  if (!record.photos.length) photo.setAttribute('aria-hidden', 'true');
  const body = newsElement('div', 'card-body');
  body.append(newsElement('div', 'meta', newsMeta(record)), newsElement('h3', '', record.title), newsElement('p', '', record.summary));
  if (record.pinned) body.prepend(newsElement('p', 'news-pinned', 'Закріплено'));
  card.append(photo, body);
  return card;
}

function listedNews(records) {
  const ids = new Set();
  return sortNews((Array.isArray(records) ? records : []).filter(record => {
    if (!validNewsRecord(record) || ids.has(record.id)) return false;
    ids.add(record.id);
    return true;
  }));
}
