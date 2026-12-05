# Travel entry and flight filters

Original public Travel root redirects to Flights. Local root and /travel should land at /flights; Explore remains directly reachable. In local Flights, downstream airline choices must be compatible with the current route, non-stop choice and inherited Explore filters. Clear Explore filters must restore compatible fixture options. Assert both in independent browser tabs.

## Browser regression
- Original /travel?hl=en redirects to /travel/flights. Local / and /travel now both reach /flights, and Explore remains one click from the header.
- In Explore select Oneworld, open Hong Kong then View flights. In the new tab two result cards show Cathay, and the inapplicable secondary airline dropdown is hidden; refresh preserves. Clear Explore filters restores Spring and other fixture carriers. The URL drops alliance, keeps the dates and destination, and refresh does not resurrect the filter.
- Reran local flight details → select outbound → select return → itinerary → reload, preserving outbound/return IDs. Fare calculation is still not backed by the whole-offer contract.
