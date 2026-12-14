import 'fake-indexeddb/auto';

// jsdom's Blob lacks `.text()` in some versions; shim it for importer tests.
if (typeof Blob !== 'undefined' && typeof Blob.prototype.text !== 'function') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (Blob.prototype as any).text = function (): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ''));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(this as Blob);
    });
  };
}
