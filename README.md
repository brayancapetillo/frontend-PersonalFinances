# FrontendPersonalFinances

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 17.3.7.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The application will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class|guard|interface|enum|module`.

## Texts and languages

The screens are written in Spanish and translated into English when the application starts.

- In a template, mark the text with `i18n`, or `i18n-<attribute>` for an attribute. In TypeScript, write it as `` $localize`…` ``.
- Run `yarn i18n:extract`. It updates `src/locale/messages.json` and lists what is missing in `src/locale/messages.en.json`, which is translated by hand.
- A unit test fails while a text has no English version.
- The categories come in English from the API and take their name from `catalogLabels.ts`.

## Installable application

The service worker only exists in a production build, so `ng serve` never installs the application nor receives notices. To try them:

1. Run `ng build`.
2. Serve `dist/frontend-personal-finances/browser` on `http://localhost:4200` with any server that answers `index.html` to unknown paths.

`ngsw-config.json` keeps the files of the application, never the answers of the API. The notices need `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in the backend.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.
