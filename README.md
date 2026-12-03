# HerMoodBloom

A period, cycle and mood tracker. This is a first version for trying out the idea.

## Features
- Period logging, with cycle day, phase, next period and fertile window estimates
- Calendar of logged and predicted days
- Mood (several per day), intensity, symptoms, flow, sleep and notes
- CSV download, delete all data, and an option to hide fertility information

## Run it
Open `index.html` in a browser. There is nothing to install.

Run the tests with `node --test tests/*.test.js`.

## Privacy
Data is stored only in your browser's local storage. It is not encrypted and not backed up,
so anyone using the same browser profile can see it, and clearing site data erases it.

## How estimates work
- Cycle length: median of the last 6 completed cycles, or the length you entered
- Next period: last start date + cycle length
- Ovulation: next period minus 14 days; fertile window: 5 days before to 1 day after
- If recent cycle lengths differ by more than 7 days, only a date range is shown

**These are estimates. Do not use this app for contraception, diagnosis or medical advice.**
For adults aged 18 and over.
