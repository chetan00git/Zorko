export default {
  worker: {
    name: 'zorko',
    compatibilityDate: '2026-12-18',
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
    assets: {
      notFoundHandling: 'single-page-application',
    },
    domains: [
      'houseofflavours.co',
      'www.houseofflavours.co',
    ],
    workersDev: true,
  },
};
