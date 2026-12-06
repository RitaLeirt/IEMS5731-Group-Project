# Other departing flights and results preferences

Ranked round-trip departures show three recommendations above price tracking and up to twelve other departures below. Expand fetches remaining matching offers in search order. Collapse restores the initial rows. With twelve or fewer other offers there is no toggle. Each extra departure must have a selectable return and fare.

Language, location and currency open separate dialogs. Selections apply with OK. Cancel, backdrop and Escape discard the draft. Currency uses existing search and filter conversion.

Observed HKG–SIN, February 18–27, 2027: 3 top plus 12 other departures initially, then 101 other departures. The supplied screenshot shows a different count. Twelve is the demo preview size.

Verified on the running 5204 service at 1440x900 and 390x760. The default January PVG-HKG query produced 24 distinct departures. Expanding switched Other from 12 to 21 with one additional POST, collapsing restored 12, and a second expansion reused the first response. Selected the last additional departure and a matching return and reached Booking options. Cancel discarded a location edit, OK saved it across reload, changing currency repriced the rows in CNY, and the language choice persisted. The mobile currency dialog fit the viewport and closed with Escape. Production build and 23 flight search tests passed.

Preference dialog visual review, December 6: opened all three reference pickers. Language and location use single-line radio rows, currency uses a name above a code, and actions stay below the scrolling list. Previously FlightDemo used 340px-wide dialogs of three different heights and marked the same currency twice. The updated FlightDemo panel uses its own 304px-wide, height-limited layout and tinted selected row. Measured all six combinations on port 5204 (1440x900 and 390x700): one checked and focused option in view, no horizontal overflow and actions below the list. Verified reverse/forward tab wrapping, arrow selection, Cancel focus restoration and OK updating the query to CNY. Production build passed.
