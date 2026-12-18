const published = listedNews(window.COUNCIL_NEWS);
const publicationList = document.querySelector('#publication-list');
if (publicationList && published.length) {
  const mainPage = publicationList.dataset.limit === '3';
  const records = mainPage ? published.slice(0, 3) : published;
  publicationList.replaceChildren(...records.map(newsCard));
  publicationList.closest('section').hidden = false;
}

const articleRoot = document.querySelector('#article-content');
if (articleRoot) {
  const id = new URLSearchParams(location.search).get('id');
  const record = published.find(item => item.id === id);
  if (record) {
    document.title = record.title + ' · Студентська рада УФКТБ УНУ';
    articleRoot.replaceChildren(newsArticle(record));
  }
}
