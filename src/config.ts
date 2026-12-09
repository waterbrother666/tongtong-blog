export const SITE = {
  title: 'tongtong',
  description: 'tongtong 的个人博客:技术笔记、教程与项目作品。',
  author: 'tongtong',
  tagline: '把做过的事情写下来',
  github: 'https://github.com/waterbrother666',
  twitter: 'https://x.com/tongtongtmj', // 推特(X):@tongtongtmj
  email: '', // 想公开联系方式就填在这里
};

// en 是页面顶部和转场幕布上的英文大字
export const NAV = [
  { href: '/', label: '首页', en: 'Tongtong' },
  { href: '/blog', label: '文章', en: 'Writing' },
  { href: '/tutorials', label: '教程', en: 'Tutorials' },
  { href: '/projects', label: '项目', en: 'Projects' },
  { href: '/archive', label: '归档', en: 'Archive' },
];
// 不在导航里、但也有自己英文大字的页面
export const EXTRA = [
  { href: '/tags', label: '标签', en: 'Tags' },
  { href: '/about', label: '关于', en: 'About' },
];

// Giscus 评论:到 https://giscus.app 填写你的公开仓库,把生成的值填到这里。留空则不显示评论区。
export const GISCUS = {
  repo: '', // 例如 'waterbrother666/tongtong-blog'
  repoId: '',
  category: 'Announcements',
  categoryId: '',
};
