"""Opt-in design tool. Print a candidate for review, never modify the catalog."""
import argparse
import json
from creator_probe import api, CHAT

BRIEFS = {
    "guide": "Presenter introducing an unrecorded renovation idea using a tile symbol",
    "data": "Robot explains an API request moving right to a programmer",
    "product": "Presenter introduces a gift concept with a glint, not an actual delivery",
}
CHOICES = {
    "guide": ["presenter-point", "presenter-present"],
    "data": ["robot-rig-wave", "robot-talk"],
    "product": ["presenter-present", "presenter-point"],
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--allow-local-attempt", required=True, action="store_true")
    parser.parse_args()
    model = next((m for m in api("tags")["models"] if m["name"] == CHAT), None)
    if not model or model.get("remote_host") or model["details"]["format"] != "gguf":
        raise RuntimeError("Local model unavailable")
    fields = {}
    for key in BRIEFS:
        fields[key] = {"type":"object","additionalProperties":False,
                       "required":["actor","ease","tone"],
                       "properties":{"actor":{"type":"string","enum":CHOICES[key]},
                                     "ease":{"type":"string","enum":["smooth","out"]},
                                     "tone":{"type":"string","enum":["neutral","warm","cool"]}}}
    schema = {"type":"object","properties":fields,"required":list(fields),"additionalProperties":False}
    result = api("chat",dict(model=CHAT,format=schema,stream=False,think=False,keep_alive=0,
                 options=dict(temperature=0,num_predict=220,num_ctx=2048),
                 messages=[{"role":"user","content":"Direct these illustrative overlays. Select actor gesture, ease and accent tone per brief. Use smooth for data flow and out for quick reveals. "+json.dumps(BRIEFS)}]))
    data = json.loads(result["message"]["content"])
    if set(data)!=set(fields):
        raise ValueError("Unexpected recipe set")
    for key,row in data.items():
        props = fields[key]["properties"]
        if set(row)!=set(props) or any(row[k] not in p["enum"] for k,p in props.items()):
            raise ValueError("Invalid direction")
    print(json.dumps(data,indent=2))


if __name__=="__main__":
    main()
