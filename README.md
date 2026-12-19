# Numbers

A fast, mobile-friendly lottery number generator with quick presets and custom rules.

## Features

- One-tap presets: **Vikinglotto** (`6/48 + 1/5`), **Eurojackpot** (`5/50 + 2/12`), and **6/49**
- Custom main and bonus number ranges and counts
- Optional odd/even balance and no-consecutive-numbers constraints
- Zero dependencies — plain HTML, CSS, and JavaScript

## Usage

Open `public/index.html` in a browser.

## Deployment

Before uploading a release, update local CSS, JavaScript, and favicon URLs with a
new cache-busting version and regenerate `upload_map.json`:

```sh
jbang update.java
deploy_ftp
```

## License

MIT License — see [LICENSE](LICENSE) for details.
