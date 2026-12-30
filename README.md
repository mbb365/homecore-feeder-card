# HomeCore Feeder

A Home Assistant card for a pet feeder, in HomeCore's shape: the pet by its feeder in the card, tap the pet to feed, the serving and the next meal under it, and a popup for meal times, what was eaten and the settings.

Made for the Aqara Smart Pet Feeder C1 over Zigbee2MQTT. Any feeder exposed the same way works: a Feed button (`button.<x>_feed` or `select.<x>_feed`) with `number.<x>_serving_size` beside it, and, when there, the feeding source, feeding size, portions per day and weight per day sensors, the mode select, the portion weight number, the error binary sensor and the child lock and LED switches.

## What it does

- **Tap the pet to feed.** The portions run down the tube into the bowl; the pet leans over and eats, and its stomach fills.
- **It shows how things stand.** The headline says it: JUST EATEN. NOT YET., NOT QUITE YET., FEED THE CAT., and after two hours without food FEED THE CAT NOW!, the sky reddening, the pet cross, the sun sad. Last fed and the amount today are written on the grass.
- **Scheduler**: the feeder's meal times, kept by the card and written to the feeder: over MQTT on Zigbee2MQTT, straight to the feeder's Lumi cluster on ZHA (which has no schedule entity). Saving the schedule replaces the one on the device, including one set in the Aqara app. Each meal has a time, its days and its portions. A meal 20 minutes overdue shows as an alert.
- **Eaten**: a fortnight of bars from the recorder, the log of feeds, and each day's total.
- **Settings**: child lock, the feeder's light, the pet's name, your own pet's photos, the MQTT topic.

The schedule and the pet's name are shared by everyone in the home: the first time an administrator saves a meal, the card makes a text helper named after the feeder (`input_text.homecore_feeder_<feeder>`) and every user's card reads it. Photos and the feed log stay with each user.

## Install

You need Home Assistant 2026.11 or later with its Marketplace (or HACS), signed in as an admin.

1. **Add the repository.** Open **Settings → Marketplace**, tap **⋮** (top right) → **Add custom repository**. Paste `https://github.com/mbb365/homecore-feeder-card`, set the type to **Dashboard**, then tap **Add**.
2. **Install the card.** Search for **HomeCore Feeder**, open it and tap **Install**.
3. **Reload** the page in your browser. In the Home Assistant app, close the app completely and open it again.
4. **Add the card** to a dashboard. Edit the dashboard, tap **Add card**, search for **HomeCore Feeder** and pick the feeder under **Feeder**: the card finds its Feed control, serving size, sensors and switches from the device. Or in YAML, with the device's id or its Feed entity:

   ```yaml
   type: custom:homecore-feeder-card
   device: 8d3f…            # from the device's page address, or
   entity: button.kitchen_feeder_feed
   ```

The feeder has to be in Home Assistant itself, paired to Zigbee2MQTT or ZHA. A feeder on an Aqara hub stays in the Aqara app: factory-reset it (hold its button about 10 seconds until the light flashes), let Zigbee2MQTT or ZHA permit joining, and it turns up as a device with all its entities.

## Options

| Option | What it is |
| --- | --- |
| `device` | The feeder's device id. The card takes every entity off it. One of `device` and `entity` is required. |
| `entity` | The feeder's Feed button (or feed select); the other parts are found on its device, or by name. |
| `name` | The card's name. Default: the button's name without "Feed". |
| `pet` | The pet's name. Settings in the card can set it too. |
| `photo_hungry`, `photo_fed` | Your own pet, cut out from the background, hungry and fed. Put the pictures in `config/www/` and give `/local/…` paths. Photos chosen in the card's Settings win over these. Without them the card shows Vanya, the cat it was made for. |
| `topic` | Where meal times are published. Default: `zigbee2mqtt/<the device's name>/set`. |

### Your own pet

In the card's **Settings** page choose two pictures: one hungry, one fed. Cut them out from their background first: on an iPhone, hold the pet in a photo until it lifts, then Copy or Share; or use any background remover. PNGs keep their transparency. The pictures are shrunk and stored with your Home Assistant user.

## Developing

```bash
npm install
npm run dev      # a pretend Home Assistant at http://localhost:5191/dev/
npm run build    # dist/homecore-feeder-card.js, the one file the Marketplace serves
```

The drawing is `src/feeder-art.js`; the card is `src/homecore-feeder-card.js`. This card grew out of the [HomeCore card](https://github.com/mbb365/homecore-card), HomeCore's test ground, and follows its measures.
