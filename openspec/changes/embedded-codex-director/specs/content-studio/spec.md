## ADDED Requirements

### Requirement: Conversational publication package
The in-app director SHALL allow the creator to request and independently edit a local publication package per destination, including titles, social caption/copy, hashtags, cover/thumbnail, video description, optional chapters and requested subtitle files and media variants. Cover and copy SHALL use approved sources, brand parameters and verified facts; publication is manual and outside this capability.

#### Scenario: User requests cover and caption after reel preview
- **WHEN** a creator asks for a distinct cover, Persian caption and hashtags for an approved variation
- **THEN** present editable alternatives tied to the same project and output version; preserve the video cut and audio unless explicit recut is requested.

#### Scenario: Output set for multiple destinations
- **WHEN** the user selects three vertical reels and one long YouTube video
- **THEN** preserve independent version/approval and requested aspect/size/metadata for each, write a manifest and local files only, and never connect or post to a social account.
