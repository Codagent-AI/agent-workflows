# Match String.trim() in the page and the run, including the byte-order mark.
def has_text:
  any(strings; test("[^\u0009-\u000d\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]"));

# Use the published item code and zero-based question index as the choice key.
def key: [.item, .question];
def choice_label: "\(.item), question \(.question)";
def targets($page):
  [ ["red", "orange", "yellow", "factory"][] as $tier
    | $page[$tier][]
    | if $tier == "factory" or (.questions | length) == 0 then
        {item: .answerItem, question: 0, tier: $tier, title,
         options: ([{id: "note", kind: "accept"}] +
           if $tier == "factory" then [{id: "file-issue", kind: "factory"}] else [] end),
         questionCard: false}
      else
        .questions | to_entries[]
        | {item: .value.answerItem, question: .key, title: .value.prompt, tier: $tier,
           options: .value.options, questionCard: true}
      end ];

def optional_string: . == null or type == "string";
def choice_shape:
  type == "object" and (.item | type == "string") and (.option | type == "string") and
  (.question | . == null or (type == "number" and . >= 0 and floor == .)) and
  (.note | optional_string) and (.other | optional_string);
def comment_shape:
  type == "object" and (.file | type == "string") and (.comment | type == "string");

def shape_errors:
  if (.action | IN("feedback", "merge") | not) then "Action must be feedback or merge." else empty end,
  if (.note | optional_string | not) then "The general note must be text." else empty end,
  if (.choices | type) != "array" then "Choices must be an array."
  else .choices | to_entries[] | select(.value | choice_shape | not) | "Invalid choice at index \(.key)." end,
  if .comments == null then empty
  elif (.comments | type) != "array" then "Comments must be an array."
  else .comments | to_entries[] | select(.value | comment_shape | not) | "Invalid comment at index \(.key)." end;

def check_choices:
  .[] | . as $choice
  | if $choice.target == null or ($choice.target.questionCard and $choice.question == null) then
      "Unknown item or question: \($choice | choice_label)."
    elif .option == "other" and .target.questionCard then
      if (.other | has_text | not) then "Other needs text for \(choice_label)." else empty end
    elif .kind == null then "Unknown option \(.option) for \(choice_label)."
    elif (.other | has_text) then "Other text requires the other option for \(choice_label)."
    else empty end;

def duplicate_choices:
  group_by(key)[] | select(length > 1) | "Duplicate choice for \(first | choice_label).";
def check_comments($evidence):
  (group_by(.file)[] | select(length > 1) | "Duplicate comment on \(first.file)."),
  (.[] | .file as $file | select(all($evidence[]; .file != $file)) | "Unknown evidence file: \($file).");

def missing($choices):
  INDEX($choices[]; key | tojson) as $chosen
  | map(select($chosen[key | tojson] == null and .tier != "factory"));

def has_work: .kind == "work" or (.note | has_text) or (.other | has_text);
def files_issue: .kind | IN("follow-up", "factory");
def default_choice:
  .options[0] as $option | {item, question, option: $option.id, kind: $option.kind, note: ""};
def answer_choice: {item, question, option, note: (.note // "")} + (if .option == "other" then {other} else {} end);
def evidence_comments($comments):
  map($comments[.file] as $comment
    | select($comment | has_text) | {file, round, comment: $comment});
def refuse: error(join("\n"));

def merge_errors($page; $choices; $comments):
  if $page.merge then empty else "Merge is unavailable. Blocking steps: \($page.blocked | join(", "))." end,
  ($choices[] | select(files_issue | not) |
    (select(.kind == "work" or .option == "other") | "Merge would drop choice \(.option) on \(choice_label)."),
    (select(.note | has_text) | "Merge would drop the note on \(choice_label).")),
  ($comments[] | select(.comment | has_text) | "Merge would drop the comment on \(.file)."),
  (select(.note | has_text) | "Merge would drop the general note.");

def feedback_errors($page; $choices; $missing; $comments):
  ($missing[] | select(.questionCard and (.tier | IN("red", "orange")))
    | "Missing answer for \(choice_label): \(.title)."),
  if $page.merge and (any($choices[]; has_work) | not) and
    (any($comments[]; .comment | has_text) | not) and (.note | has_text | not)
  then "This feedback asks for no work." else empty end;

$page[0] as $round
| [shape_errors] as $errors
| if ($errors | length) > 0 then $errors | refuse else . end
| targets($round) as $targets
| INDEX($targets[]; key | tojson) as $by_key
| [.choices[] | . as $choice
    | $by_key[[.item, (.question // 0)] | tojson] as $target
    | . + {target: $target, kind: ([$target.options[]? | select(.id == $choice.option) | .kind] | first)}
  ] as $resolved
| ($resolved | map(.question //= 0)) as $choices
| (.comments // []) as $comments
| ($targets | missing($choices)) as $missing
| ($choices + [$missing[] | select(.tier == "yellow" or (.questionCard | not)) | default_choice]) as $complete
| [
    ($resolved | check_choices),
    ($choices | duplicate_choices),
    ($comments | check_comments($round.screenshots + $round.commands)),
    if .action == "merge" then merge_errors($round; $choices; $comments)
    else feedback_errors($round; $complete; $missing; $comments) end
  ] as $problems
| if ($problems | length) > 0 then $problems | refuse else . end
| {action, round: $round.round, head: $round.head} as $header
| if .action == "merge" then
    [$complete[] | select(files_issue) | answer_choice] as $filing
    | $header + if ($filing | length) > 0 then {answers: $filing} else {} end
  else
    (INDEX($comments[]; .file) | map_values(.comment)) as $by_file
    | $header + {
        answers: ([$complete[] | answer_choice] +
          if (.note | has_text) then [{item: "note", question: 0, option: "", note}] else [] end),
        screenshotComments: ($round.screenshots | evidence_comments($by_file)),
        commandComments: ($round.commands | evidence_comments($by_file) | map({ref: .file, round, comment}))
      }
  end
