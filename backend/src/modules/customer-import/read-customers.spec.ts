import { readCustomers } from './read-customers';

const problems = (line: string, header = 'Name,Phone,Email,Udhar') =>
  readCustomers(`${header}\n${line}`).rows[0].problems;

describe('readCustomers', () => {
  it('reads a full row', () => {
    const { rows } = readCustomers(
      'Name,Mobile No.,Address,Area,Udhar (₹),Email\nRamesh  Sharma,+91 98765-43210,"12, Station Road",Sector 4,"₹1,250.50",R@X.com',
    );
    expect(rows).toEqual([
      {
        line: 2,
        name: 'Ramesh Sharma',
        phone: '9876543210',
        address: '12, Station Road',
        area: 'Sector 4',
        email: 'r@x.com',
        udhar: 1250.5,
        problems: [],
      },
    ]);
  });

  it('knows Hindi headings, in any order, and lists the ones it does not use', () => {
    const file = readCustomers('मोबाइल,नाम,बकाया,Remarks\n9876543210,रमेश,100,x');
    expect(file.rows[0]).toMatchObject({ name: 'रमेश', phone: '9876543210', udhar: 100, problems: [] });
    expect(file.ignoredColumns).toEqual(['Remarks']);
  });

  it('needs a name and a phone column', () => {
    expect(readCustomers('Phone\n1').missingColumns).toEqual(['name']);
    expect(readCustomers('').missingColumns).toEqual(['name', 'phone']);
  });

  it.each([
    [',9876543210', 'NAME_MISSING'],
    ['A,', 'PHONE_MISSING'],
    ['A,12345', 'PHONE_INVALID'],
    ['A,9.87654E+09', 'PHONE_INVALID'],
    ['A,1876543210', 'PHONE_INVALID'],
    ['A,9876543210,nope', 'EMAIL_INVALID'],
    ['A,9876543210,,abc', 'UDHAR_INVALID'],
    ['A,9876543210,,-50', 'UDHAR_INVALID'],
    ['A,9876543210,,5000000', 'UDHAR_INVALID'],
    [`${'A'.repeat(101)},9876543210`, 'TEXT_TOO_LONG'],
    ['????,9876543210', 'TEXT_UNREADABLE'],
  ])('%s is %s', (line, problem) => {
    expect(problems(line)).toEqual([problem]);
  });

  it('accepts a number Excel wrote as 9876543210.0, a leading 0, and a dash for no udhar', () => {
    expect(problems('A,9876543210.0')).toEqual([]);
    expect(problems('A,09876543210,,-')).toEqual([]);
  });

  it('keeps the first of a repeated phone or email, and counts lines like Excel does', () => {
    const { rows } = readCustomers(
      'Name,Phone,Email\nA,9876543210,a@x.com\n\nB,+919876543210,\nC,9876543211,A@x.com',
    );
    expect(rows.map(({ line, problems: found }) => [line, found])).toEqual([
      [2, []],
      [4, ['PHONE_REPEATED']],
      [5, ['EMAIL_REPEATED']],
    ]);
  });
});
