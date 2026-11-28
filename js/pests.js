/* ==========================================================================
   HARVEST CALENDAR NAIJA – js/pests.js  (simple pest & disease guide)
   --------------------------------------------------------------------------
   For the main crops on the site: what you SEE (signs), how to PREVENT it,
   and WHEN to ask an extension officer. General and careful on purpose:
     - NO brand names and NO chemical doses. If a spray is needed, the ADP
       extension officer says which product is approved and how to use it.
     - Prevention first: clean seed, rotation, timing, hygiene.
   Written from IITA, FAO and NAERLS farmer guides. Used by tools/build.js
   to make /pests.
   kind: "pest" (insect or animal), "disease" (germ or virus), "weed", "storage"
   ========================================================================== */
"use strict";
const PEST_GUIDE = [
  { crop: "maize", problems: [
    { name: "Fall armyworm", kind: "pest",
      signs: "Ragged holes and see-through \"windows\" in young leaves. Wet, sawdust-like droppings inside the funnel (the middle of the plant). Green to brown caterpillars with a pale upside-down \"Y\" on the head.",
      prevent: ["Plant early, with the first steady rains, at the same time as your neighbours.", "From one week after the seeds come up, check about 20 plants in different parts of the farm every week.", "Crush egg masses and small caterpillars by hand.", "Keep the farm weed-free; growing beans or another legume between the maize can help."],
      ask: "Many plants have fresh damage in the funnel (for example 2 or more of every 10 you check), or the caterpillars are big." },
    { name: "Maize streak virus", kind: "disease",
      signs: "Thin, broken yellow streaks running along the leaves. Young plants stay short and the cobs are small or empty. Tiny leafhopper insects spread it.",
      prevent: ["Plant a streak-resistant variety from a trusted seed seller.", "Do not plant late next to older maize.", "Pull out badly streaked young plants early and keep grass weeds down."],
      ask: "Many young plants show streaks in the first month." },
    { name: "Striga (witchweed)", kind: "weed",
      signs: "Maize looks yellow, wilted and short even after rain. Small plants with pink or purple flowers grow from the soil at the foot of the maize. Most common in the North and Middle Belt.",
      prevent: ["Pull Striga before it flowers, then burn or bury it, so it cannot drop seed.", "Rotate with soybean, cowpea or groundnut, which make Striga seeds sprout and die.", "Use Striga-tolerant maize varieties and add manure or compost."],
      ask: "Striga covers most of the farm, or you want to know which tolerant varieties are sold near you." },
    { name: "Mouldy grain (aflatoxin)", kind: "storage",
      signs: "Green, yellow-green or grey mould on cobs or grain, or grain that smells musty. The poison (aflatoxin) cannot be seen, smelt or cooked away.",
      prevent: ["Harvest on time; do not leave dry cobs in the rain.", "Dry the grain well on a tarpaulin, not on bare soil.", "Store in clean bags on pallets, off the floor, in a dry room.", "Sort out broken and mouldy grain. Never eat it or feed it to animals."],
      ask: "A lot of your stored grain has mould." }
  ] },
  { crop: "cassava", problems: [
    { name: "Cassava mosaic disease", kind: "disease",
      signs: "Leaves with patches of yellow and green, twisted, narrow or curled. Plants stay small and the roots are fewer and smaller. Whiteflies and sick cuttings spread it.",
      prevent: ["Plant clean cuttings from healthy plants, or improved resistant varieties from your ADP or a registered seller.", "Never take cuttings from sick plants.", "Pull out and destroy sick plants in the first 3 months."],
      ask: "More than a few plants show the mosaic, or you need clean cuttings." },
    { name: "Cassava green mite and mealybug", kind: "pest",
      signs: "Tiny yellow specks on leaves; leaves become small and pale. Bunched, cabbage-like tops at the growing tip. Worse in the dry season.",
      prevent: ["Plant at the start of the rains so plants are strong before the dry season.", "Use healthy cuttings and keep the soil fed with manure."],
      ask: "Many plants have bunched tops or lose most of their leaves." },
    { name: "Cassava bacterial blight", kind: "disease",
      signs: "Angular, wet-looking spots on leaves; leaves wilt and fall; gum oozes from stems; shoot tips die back.",
      prevent: ["Use clean cuttings and resistant varieties.", "Rotate with other crops.", "Burn infected stems, and clean your cutlass after cutting sick plants."],
      ask: "Plants are wilting and dying back across the farm." }
  ] },
  { crop: "white-yam", problems: [
    { name: "Yam anthracnose (dieback)", kind: "disease",
      signs: "Small dark brown or black spots on leaves that join up; leaves turn black and dry; vines die back from the tip. Worse in wet weather.",
      prevent: ["Plant healthy setts of tolerant varieties.", "Stake the vines so air can move.", "Remove and burn badly spotted leaves and vines.", "Do not plant yam on the same land year after year."],
      ask: "The leaves of many plants turn black quickly." },
    { name: "Nematodes and dry rot", kind: "storage",
      signs: "Cracked, knobbly tuber skin; dry, brown, corky rot just under the skin; tubers rotting in the barn.",
      prevent: ["Plant setts from clean, healthy-looking tubers.", "Rotate with cereals or legumes.", "Dig gently to avoid cuts and bruises.", "Store in a cool, shaded, airy barn and remove rotten tubers every week."],
      ask: "Many tubers crack or rot soon after harvest." }
  ] },
  { crop: "rice", problems: [
    { name: "Rice blast", kind: "disease",
      signs: "Diamond-shaped spots on leaves with grey centres and brown edges. The neck below the grain head turns dark and breaks, and the grains are empty.",
      prevent: ["Plant resistant varieties and clean seed.", "Do not put too much nitrogen fertiliser at once.", "Use the right spacing, and remove straw from sick fields after harvest."],
      ask: "Spots spread fast or many grain heads break." },
    { name: "Rice yellow mottle virus", kind: "disease",
      signs: "Yellow or orange mottling and streaks on leaves; short plants with few tillers; small, partly empty heads.",
      prevent: ["Plant resistant varieties.", "Destroy stubble and stray rice plants after harvest.", "Plant at the same time as your neighbours and remove sick plants early."],
      ask: "Patches of yellow, stunted plants appear and grow." },
    { name: "Grain-eating birds", kind: "pest",
      signs: "Flocks of small birds eating the grain from the milky stage until harvest.",
      prevent: ["Plant at the same time as neighbours so the birds spread out.", "Guard the farm early morning and evening; use reflective tape or nets on small plots.", "Harvest on time."],
      ask: "Very large flocks arrive. Big bird outbreaks are handled by government teams, so report them." }
  ] },
  { crop: "sorghum-guinea-corn", problems: [
    { name: "Striga (witchweed)", kind: "weed",
      signs: "Sorghum looks yellow and wilted even after rain; pink or purple flowered plants grow at its foot.",
      prevent: ["Pull Striga before it flowers.", "Rotate with cowpea, groundnut or soybean.", "Use tolerant varieties and add manure."],
      ask: "Striga is in most of the farm." },
    { name: "Stem borers", kind: "pest",
      signs: "The middle leaf of young plants dies (\"dead heart\"); holes in stems; stems break; heads with empty grain.",
      prevent: ["Destroy or use up old stalks before the next rains, because borers sleep inside them.", "Plant early, and grow legumes between the rows."],
      ask: "Many young plants have dead hearts." }
  ] },
  { crop: "pearl-millet", problems: [
    { name: "Downy mildew (green ear)", kind: "disease",
      signs: "Yellow streaks on leaves with white powdery growth underneath on damp mornings. The head grows small leaves instead of grain.",
      prevent: ["Use treated or resistant seed from a trusted seller.", "Pull out and burn sick plants early.", "Rotate with legumes."],
      ask: "Many heads turn leafy." },
    { name: "Striga (witchweed)", kind: "weed",
      signs: "Millet is yellow and stunted; small pink or purple flowered plants at its foot.",
      prevent: ["Pull Striga before it seeds.", "Rotate with legumes and add manure."],
      ask: "Striga is spreading across the farm." }
  ] },
  { crop: "cowpea-beans", problems: [
    { name: "Pod borer and pod-sucking bugs", kind: "pest",
      signs: "Flowers and young pods fall off; flowers and pods are webbed together; holes in pods; shrivelled seeds with dark spots.",
      prevent: ["Plant at the right time for your area.", "Grow cowpea between rows of sorghum, millet or maize.", "Check flowers and pods twice a week from the start of flowering."],
      ask: "You see webbing or holes on many flowers and pods: cowpea often needs protection at flowering, and the officer will advise what is safe." },
    { name: "Aphids", kind: "pest",
      signs: "Groups of small black insects on young shoots and flowers; curled, sticky leaves. They can spread viruses.",
      prevent: ["Plant early; ladybirds eat aphids, so do not kill them.", "Wash off small groups with water and remove badly infested shoots."],
      ask: "Aphids cover most plants." },
    { name: "Storage weevils (bruchids)", kind: "storage",
      signs: "Small round holes in stored beans, with powder in the bag.",
      prevent: ["Dry the beans well.", "Store in airtight containers or airtight triple-layer bags, filled and tied tightly.", "Do not mix new beans with old, infested beans."],
      ask: "Your stored beans are badly attacked." }
  ] },
  { crop: "groundnut", problems: [
    { name: "Groundnut rosette", kind: "disease",
      signs: "Plants stay short and bushy; leaves are small, yellow or mottled; few pods. Aphids spread it.",
      prevent: ["Plant early with the rains.", "Plant close together (a full, even stand).", "Use resistant varieties and pull out sick plants early."],
      ask: "Many plants are bushy and yellow." },
    { name: "Leaf spots", kind: "disease",
      signs: "Brown to black round spots on leaves, sometimes with a yellow ring; leaves fall early.",
      prevent: ["Do not plant groundnut on the same land two years running.", "Bury or remove old crop leftovers.", "Use resistant varieties."],
      ask: "Most leaves are spotted before the pods are full." },
    { name: "Mouldy nuts (aflatoxin)", kind: "storage",
      signs: "Grey-green or yellow-green mould on pods or nuts, or shrivelled, discoloured nuts.",
      prevent: ["Harvest when ready, dry quickly off the ground, and store dry.", "Sort out damaged and mouldy nuts. Never eat them."],
      ask: "Much of your harvest is mouldy." }
  ] },
  { crop: "tomato", problems: [
    { name: "Tomato leaf miner (Tuta absoluta)", kind: "pest",
      signs: "Pale, see-through patches (mines) in leaves that turn brown; tiny holes in fruit with dark droppings. It spreads very fast and can destroy a whole farm.",
      prevent: ["Start with healthy seedlings from a clean nursery covered with fine insect net.", "Pick off and bag infested leaves and fruit; do not leave them on the farm.", "Destroy the old crop straight after harvest.", "Do not grow tomato all year on the same land."],
      ask: "As soon as you see mines in the leaves. Act quickly: ask about traps and safe, approved control." },
    { name: "Bacterial wilt", kind: "disease",
      signs: "The plant wilts suddenly in the heat of the day while its leaves are still green, and does not recover. A cut stem in clear water shows milky threads.",
      prevent: ["There is no cure: pull out and destroy wilted plants (do not compost them).", "Do not plant tomato, pepper, garden egg or potato on that land for a few seasons.", "Use raised beds and good drainage."],
      ask: "Wilting spreads from plant to plant." },
    { name: "Leaf blights", kind: "disease",
      signs: "Brown spots with rings like a target on older leaves (early blight), or large dark, greasy patches on leaves and fruit in cool, wet weather (late blight).",
      prevent: ["Stake plants and space them well.", "Water the soil, not the leaves.", "Remove spotted lower leaves and rotate crops."],
      ask: "Spots spread fast after rain." }
  ] },
  { crop: "hot-pepper", problems: [
    { name: "Leaf curl and mosaic viruses", kind: "disease",
      signs: "Curled, crinkled leaves with yellow-green patches; short plants; few, misshapen fruits. Whiteflies and aphids spread them.",
      prevent: ["Use healthy seedlings raised under insect net.", "Pull out sick plants early and keep weeds down.", "Do not plant next to an old, sick pepper or tomato farm."],
      ask: "Many plants curl and stop fruiting." },
    { name: "Damping-off (nursery)", kind: "disease",
      signs: "Seedlings fall over at the soil line and die.",
      prevent: ["Use clean, well-drained nursery soil.", "Sow thinly and do not over-water."],
      ask: "Your whole nursery keeps failing." },
    { name: "Fruit rot (anthracnose)", kind: "disease",
      signs: "Sunken, dark, round spots on fruit, often in wet weather.",
      prevent: ["Pick ripe fruit on time and remove rotten fruit from the farm.", "Space plants so they dry quickly after rain."],
      ask: "Many fruits rot." }
  ] },
  { crop: "okra", problems: [
    { name: "Yellow vein and leaf curl viruses", kind: "disease",
      signs: "Yellow veins, curled leaves and small, pale pods. Whiteflies spread it.",
      prevent: ["Plant early and keep weeds down.", "Pull out sick plants as soon as you see them."],
      ask: "Most plants show yellow veins." },
    { name: "Flea beetles", kind: "pest",
      signs: "Many small round holes in the leaves of young plants.",
      prevent: ["Plant early so plants are strong; healthy older plants usually outgrow the damage.", "Keep the farm clean of old crop leftovers."],
      ask: "Young plants are being eaten down." }
  ] },
  { crop: "plantain", problems: [
    { name: "Black sigatoka (leaf spot)", kind: "disease",
      signs: "Small yellow streaks on leaves that turn dark brown to black; leaves die early and bunches stay small.",
      prevent: ["Cut off dead and badly spotted leaves and chop them on the ground.", "Space plants, drain wet spots and keep weeds down.", "Feed the soil with manure or mulch."],
      ask: "Most leaves are black before the bunch is ready." },
    { name: "Banana weevil and nematodes", kind: "pest",
      signs: "Weak plants that fall over, often when carrying a bunch; tunnels in the base (corm).",
      prevent: ["Plant clean suckers: peel off the roots and any dark, tunnelled parts before planting.", "Chop up old stems after harvest so weevils cannot breed in them."],
      ask: "Many plants fall over." }
  ] },
  { crop: "cocoa", problems: [
    { name: "Black pod disease", kind: "disease",
      signs: "A brown spot on the pod that spreads until the whole pod turns black, sometimes with white mould in wet weather.",
      prevent: ["Harvest ripe pods every 1 to 2 weeks.", "Remove black pods and bury or burn them away from the trees.", "Prune and manage shade so air and light get in; drain wet spots."],
      ask: "Many pods turn black in the rainy season. Ask which treatment is approved and how to use it safely." },
    { name: "Mirids (capsids)", kind: "pest",
      signs: "Dark, sunken spots on pods and young shoots; shoots die back.",
      prevent: ["Check trees regularly and keep the canopy healthy and even.", "Fill gaps in the farm with new seedlings."],
      ask: "Shoots are dying back in patches." }
  ] }
];
if (typeof module !== "undefined") module.exports = { PEST_GUIDE };
