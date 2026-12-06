# Where is upstate NY?

For me, this project was born out of a lifelong debate with my friends and family, all hailing from different parts of the best state in the country. New York is massive and diverse, with most of its population concentrated in New York City and my home of Long Island. "Upstate" can mean very different things to different people, which is why differing definitions based on place is a core feature of this web application. 

## The basic premise 

This web app invites the user to answer a simple question: what counties "count" as upstate New York? Before submitting their vote, the user inputs what county in New York they're from (or if they're from outside New York, "Not from New York"). Once the user's vote has been submitted, they are able to see how the rest of users voted and filter by county. I chose a color ramp with high contrast between percentages, so different definitions of "upstate" is clear to see immediately. 

## Architecture 

The architecture of the web app is relatively simple, with a county shapefile converted to SVG for the purposes of visualization. I used a remote database on Cloudflare to store votes, and a worker that sends and retrieves information. This was my first time working with Cloudflare, so it was a great to get experience working with command-line tools to set up my remote database. 
