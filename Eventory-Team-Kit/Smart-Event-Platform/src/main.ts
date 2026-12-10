import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { startLanguage } from './app/shared/i18n/language-boot';

// Arabic (brief 31) is set up before the first render: lang/dir, the font and the translator.
startLanguage()
  .catch(() => undefined)
  .then(() => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
