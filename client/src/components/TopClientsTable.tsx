import type { TopClient } from '../types/client';

type TopClientsTableProps = {
  clients: TopClient[];
};

const formatNumber = (value: number): string => new Intl.NumberFormat('en-US').format(value);

export function TopClientsTable({ clients }: TopClientsTableProps) {
  return (
    <div className="top-clients">
      <div className="top-clients__table-wrap" aria-hidden={false}>
        <table className="top-clients__table">
          <thead>
            <tr>
              <th scope="col" className="col-rank">
                Rank
              </th>
              <th scope="col" className="col-name">
                Client name
              </th>
              <th scope="col" className="col-amount">
                Total amount
              </th>
              <th scope="col" className="col-count">
                Successful transactions
              </th>
            </tr>
          </thead>
          <tbody>
            {clients.map((client, index) => (
              <tr key={`${client.clientName}-${index}`}>
                <td className="col-rank">
                  <span className="rank-badge">{index + 1}</span>
                </td>
                <td className="col-name">
                  <span className="client-name">{client.clientName}</span>
                </td>
                <td className="col-amount">{formatNumber(client.totalAmount)}</td>
                <td className="col-count">{formatNumber(client.transactionCount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="top-clients__cards" aria-label="Top clients list">
        {clients.map((client, index) => (
          <article className="client-card" key={`${client.clientName}-card-${index}`}>
            <div className="client-card__header">
              <span className="rank-badge">{index + 1}</span>
              <h3 className="client-card__name">{client.clientName}</h3>
            </div>
            <dl className="client-card__stats">
              <div className="client-card__stat">
                <dt>Total amount</dt>
                <dd>{formatNumber(client.totalAmount)}</dd>
              </div>
              <div className="client-card__stat">
                <dt>Successful transactions</dt>
                <dd>{formatNumber(client.transactionCount)}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </div>
  );
}
