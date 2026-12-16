const { runParallelIndexing, getLatestActiveVersion, setLatestActiveVersion } = require('../engine/parallel/supervisor');
const indexRepository = require('../repositories/indexRepository');
const searchService = require('./searchService');

exports.warmIndexVersion = async () => {
  const versions = await indexRepository.findRecentVersions(1);
  if (versions[0]) {
    setLatestActiveVersion(versions[0]);
  }
};

exports.rebuildIndex = async (shards = 4) => {
  const result = await runParallelIndexing(shards);
  searchService.clearSearchCache();
  return result;
};

exports.getIndexStatus = async () => {
  const cached = getLatestActiveVersion();
  const versions = await indexRepository.findRecentVersions(10);
  const dbActive = versions.find(v => v.status === 'active') || versions[0] || null;
  const activeVersion = (cached && (!dbActive || cached.version_number >= dbActive.version_number))
    ? cached
    : dbActive;

  if (activeVersion && (!cached || activeVersion.version_number > cached.version_number)) {
    setLatestActiveVersion(activeVersion);
  }

  return { activeVersion, history: versions };
};
