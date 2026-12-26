# V3 test checklist

Use a new test room. The local copy still points to the same Supabase database as the live site.

- Join from a second private window. Change the dropdown, check the second editor and rejoin to verify persistence. Switching languages keeps the same text. Old V2 clients continue to show Python.
- Run Python with print(input()) and a line in Input. Only the person pressing Run should see output.
- Try console.log(readline()) in JavaScript. Check Copy, Clear and Stop.
- Check C, C++ and Java highlighting and downloads. They are editor only.
- Verify on Safari as well as Chromium before publishing.

Next milestones: verify real provider logins and guest linking, extend the dashboard, add host permissions.
