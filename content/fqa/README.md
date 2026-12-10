# C-value (coefficient of conservatism) lists

Put a CSV here named `louisiana.csv` with at least these columns (Universal FQA export
format works):

    scientific_name,c,native

- `c` is 0 to 10.
- `native` is `native` or `non-native`.

Candidate sources for Louisiana:

- USGS: *A Floristic Quality Assessment system for the coastal prairie of Louisiana*
  (https://pubs.usgs.gov/publication/70206481). A USGS publication, so likely public
  domain, but check the author list and ask.
- CRMS coastal marsh FQI list (https://www.lacoast.gov/crms2/html/veg_fqi.htm).
- Universal FQA databases (https://universalfqa.org), which host several regional lists.

The builder runs `--fqa content/fqa/louisiana.csv` automatically when the file exists.
Do not ship a list in the paid app until its authors confirm reuse is OK.
When a species has no C-value, the app says "Not rated here yet". Non-native
species never get a C-value (the FQA method rates natives only).
