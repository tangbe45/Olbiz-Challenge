export type TopClient = {
  clientName: string;
  totalAmount: number;
  transactionCount: number;
};

export type TopClientsPeriod = {
  startDate: string;
  endDate: string;
};

export type TopClientsResponse = {
  success: boolean;
  period: TopClientsPeriod;
  count: number;
  data: TopClient[];
};
