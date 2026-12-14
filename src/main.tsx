import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import App from './App';
import { IndexedDBAdapter } from './storage';
import { StorageProvider } from './ui/StorageProvider';
import './styles.css';

const adapter = new IndexedDBAdapter();

adapter.init().then(() => {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <HashRouter>
        <StorageProvider adapter={adapter}>
          <App />
        </StorageProvider>
      </HashRouter>
    </React.StrictMode>,
  );
});
