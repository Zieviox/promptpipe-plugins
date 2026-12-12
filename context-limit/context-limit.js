"use strict";
// Context limit (D43): the largest message that goes, for the chat's profile. The app asks it
// with `limit_get` when it builds a message (and when it draws Quick edit, so it answers at once)
// and gives each block that adds text its room under the limit.
const ID = "context-limit";

const limit_get = (input, { chat }) => {
  const max = Number(PP.plugin_setting_get(PP.state_get(), chat, ID, "max")) || 0;
  return max > 0 ? { max } : {};
};

PP.plugin_set({ hooks: { limit_get } });
